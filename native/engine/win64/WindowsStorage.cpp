#include <algorithm>
#include <condition_variable>
#include <deque>
#include <mutex>
#include <thread>
#include <unordered_map>
#include <vector>

#include "base/std/container/string.h"
#include "bindings/jswrapper/SeApi.h"
#include "storage/local-storage/LocalStorage.h"

void flushWindowsStorage();
void shutdownWindowsStorage();

namespace {
enum class OpKind {
    Set,
    Remove,
    Clear,
};

struct WriteOp {
    OpKind kind = OpKind::Set;
    ccstd::string key;
    ccstd::string value;
};

struct AsyncStorageState {
    std::mutex mutex;
    std::condition_variable workCv;
    std::condition_variable flushCv;
    std::unordered_map<ccstd::string, ccstd::string> cache;
    std::vector<ccstd::string> keys;
    std::deque<WriteOp> queue;
    std::thread worker;
    bool enabled = false;
    bool stopping = false;
    bool workerBusy = false;
};

AsyncStorageState gStorage;

void enqueueLocked(WriteOp &&op) {
    if (op.kind == OpKind::Clear) {
        gStorage.queue.clear();
        gStorage.queue.push_back(std::move(op));
        return;
    }

    if (op.kind == OpKind::Remove) {
        auto it = std::remove_if(gStorage.queue.begin(), gStorage.queue.end(), [&](const WriteOp &item) {
            return item.kind != OpKind::Clear && item.key == op.key;
        });
        gStorage.queue.erase(it, gStorage.queue.end());
        gStorage.queue.push_back(std::move(op));
        return;
    }

    for (auto it = gStorage.queue.begin(); it != gStorage.queue.end(); ++it) {
        if (it->kind == OpKind::Set && it->key == op.key) {
            it->value = std::move(op.value);
            return;
        }
    }

    auto removed = std::remove_if(gStorage.queue.begin(), gStorage.queue.end(), [&](const WriteOp &item) {
        return item.kind == OpKind::Remove && item.key == op.key;
    });
    gStorage.queue.erase(removed, gStorage.queue.end());
    gStorage.queue.push_back(std::move(op));
}

void workerLoop() {
    for (;;) {
        WriteOp op;
        {
            std::unique_lock<std::mutex> lock(gStorage.mutex);
            gStorage.workCv.wait(lock, [] { return gStorage.stopping || !gStorage.queue.empty(); });
            if (gStorage.queue.empty()) {
                if (gStorage.stopping) break;
                continue;
            }
            op = std::move(gStorage.queue.front());
            gStorage.queue.pop_front();
            gStorage.workerBusy = true;
        }

        switch (op.kind) {
            case OpKind::Set:
                localStorageSetItem(op.key, op.value);
                break;
            case OpKind::Remove:
                localStorageRemoveItem(op.key);
                break;
            case OpKind::Clear:
                localStorageClear();
                break;
        }

        {
            std::lock_guard<std::mutex> lock(gStorage.mutex);
            gStorage.workerBusy = false;
            if (gStorage.queue.empty()) {
                gStorage.flushCv.notify_all();
            }
        }
    }
}

bool fastLocalStorageGetItem(se::State &state) {
    const auto &args = state.args();
    if (args.size() != 1) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    const ccstd::string key = args[0].toStringForce();
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            const auto it = gStorage.cache.find(key);
            if (it != gStorage.cache.end()) state.rval().setString(it->second);
            else state.rval().setNull();
            return true;
        }
    }
    ccstd::string value;
    if (localStorageGetItem(key, &value)) state.rval().setString(value);
    else state.rval().setNull();
    return true;
}
SE_BIND_FUNC(fastLocalStorageGetItem)

bool fastLocalStorageSetItem(se::State &state) {
    const auto &args = state.args();
    if (args.size() != 2) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    ccstd::string key = args[0].toStringForce();
    ccstd::string value = args[1].toStringForce();
    bool queued = false;
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            auto it = gStorage.cache.find(key);
            if (it == gStorage.cache.end()) {
                gStorage.keys.push_back(key);
                gStorage.cache.emplace(key, value);
            } else {
                it->second = value;
            }
            enqueueLocked({OpKind::Set, std::move(key), std::move(value)});
            queued = true;
        }
    }
    if (queued) {
        gStorage.workCv.notify_one();
    } else {
        localStorageSetItem(key, value);
    }
    return true;
}
SE_BIND_FUNC(fastLocalStorageSetItem)

bool fastLocalStorageRemoveItem(se::State &state) {
    const auto &args = state.args();
    if (args.size() != 1) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    ccstd::string key = args[0].toStringForce();
    bool queued = false;
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            if (gStorage.cache.erase(key) > 0) {
                gStorage.keys.erase(std::remove(gStorage.keys.begin(), gStorage.keys.end(), key),
                                    gStorage.keys.end());
            }
            enqueueLocked({OpKind::Remove, std::move(key), {}});
            queued = true;
        }
    }
    if (queued) {
        gStorage.workCv.notify_one();
    } else {
        localStorageRemoveItem(key);
    }
    return true;
}
SE_BIND_FUNC(fastLocalStorageRemoveItem)

bool fastLocalStorageClear(se::State &state) {
    if (!state.args().empty()) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    bool queued = false;
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            gStorage.cache.clear();
            gStorage.keys.clear();
            enqueueLocked({OpKind::Clear, {}, {}});
            queued = true;
        }
    }
    if (queued) {
        gStorage.workCv.notify_one();
    } else {
        localStorageClear();
    }
    return true;
}
SE_BIND_FUNC(fastLocalStorageClear)

bool fastLocalStorageKey(se::State &state) {
    const auto &args = state.args();
    if (args.size() != 1) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    const int index = args[0].toInt32();
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            if (index >= 0 && static_cast<size_t>(index) < gStorage.keys.size()) {
                state.rval().setString(gStorage.keys[static_cast<size_t>(index)]);
            } else {
                state.rval().setNull();
            }
            return true;
        }
    }
    ccstd::string key;
    localStorageGetKey(index, &key);
    state.rval().setString(key);
    return true;
}
SE_BIND_FUNC(fastLocalStorageKey)

bool fastLocalStorageGetLength(se::State &state) {
    if (!state.args().empty()) {
        SE_REPORT_ERROR("Invalid number of arguments");
        return false;
    }
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (gStorage.enabled) {
            state.rval().setInt32(static_cast<int32_t>(gStorage.keys.size()));
            return true;
        }
    }
    int count = 0;
    localStorageGetLength(count);
    state.rval().setInt32(count);
    return true;
}
SE_BIND_PROP_GET(fastLocalStorageGetLength)

bool enableAsyncLocalStorage(se::State &state) {
    state.rval().setBoolean(false);
    const auto &args = state.args();
    if (args.size() != 1 || !args[0].isObject()) return true;

    bool shouldInit = false;
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        shouldInit = !gStorage.enabled;
    }

    if (shouldInit) {
        int count = 0;
        localStorageGetLength(count);
        std::unordered_map<ccstd::string, ccstd::string> snapshot;
        std::vector<ccstd::string> snapshotKeys;
        const size_t reserveCount = count > 0 ? static_cast<size_t>(count) : 0;
        snapshot.reserve(reserveCount);
        snapshotKeys.reserve(reserveCount);
        for (int i = 0; i < count; ++i) {
            ccstd::string key;
            localStorageGetKey(i, &key);
            if (key.empty()) continue;
            ccstd::string value;
            if (localStorageGetItem(key, &value) && snapshot.find(key) == snapshot.end()) {
                snapshotKeys.push_back(key);
                snapshot.emplace(std::move(key), std::move(value));
            }
        }

        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (!gStorage.enabled) {
            gStorage.cache = std::move(snapshot);
            gStorage.keys = std::move(snapshotKeys);
            gStorage.queue.clear();
            gStorage.stopping = false;
            gStorage.workerBusy = false;
            gStorage.enabled = true;
            gStorage.worker = std::thread(workerLoop);
        }
    }

    se::Object *target = args[0].toObject();
    const bool ok =
        target->defineFunction("getItem", _SE(fastLocalStorageGetItem)) &&
        target->defineFunction("setItem", _SE(fastLocalStorageSetItem)) &&
        target->defineFunction("removeItem", _SE(fastLocalStorageRemoveItem)) &&
        target->defineFunction("clear", _SE(fastLocalStorageClear)) &&
        target->defineFunction("key", _SE(fastLocalStorageKey)) &&
        target->defineProperty("length", _SE(fastLocalStorageGetLength), nullptr);
    state.rval().setBoolean(ok);
    return true;
}
SE_BIND_FUNC(enableAsyncLocalStorage)

bool jsFlushWindowsStorage(se::State &state) {
    flushWindowsStorage();
    state.rval().setUndefined();
    return true;
}
SE_BIND_FUNC(jsFlushWindowsStorage)

bool registerStorage(se::Object *global) {
    // Register cleanup BEFORE register_sys_localStorage registers localStorageFree()
    // so the background writer always drains and joins before sqlite3_close().
    se::ScriptEngine::getInstance()->addBeforeCleanupHook(shutdownWindowsStorage);
    return global->defineFunction("theEndEnableAsyncLocalStorage", _SE(enableAsyncLocalStorage)) &&
           global->defineFunction("theEndFlushStorage", _SE(jsFlushWindowsStorage));
}
} // namespace

void registerWindowsStorage() {
    se::ScriptEngine::getInstance()->addRegisterCallback(registerStorage);
}

void flushWindowsStorage() {
    std::unique_lock<std::mutex> lock(gStorage.mutex);
    if (!gStorage.enabled) return;
    gStorage.flushCv.wait(lock, [] {
        return !gStorage.enabled || (gStorage.queue.empty() && !gStorage.workerBusy);
    });
}

void shutdownWindowsStorage() {
    std::thread workerToJoin;
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        if (!gStorage.enabled) return;
        gStorage.stopping = true;
        workerToJoin = std::move(gStorage.worker);
    }
    gStorage.workCv.notify_all();
    if (workerToJoin.joinable()) {
        workerToJoin.join();
    }
    {
        std::lock_guard<std::mutex> lock(gStorage.mutex);
        gStorage.cache.clear();
        gStorage.keys.clear();
        gStorage.queue.clear();
        gStorage.workerBusy = false;
        gStorage.stopping = false;
        gStorage.enabled = false;
        gStorage.flushCv.notify_all();
    }
}
