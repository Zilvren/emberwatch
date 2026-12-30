#include <Windows.h>
#include "application/ApplicationManager.h"
#include "bindings/jswrapper/SeApi.h"
#include "platform/BasePlatform.h"
#include "platform/interfaces/modules/ISystemWindow.h"
#include "platform/interfaces/modules/ISystemWindowManager.h"

namespace {
struct WindowBounds {
    HWND handle = nullptr;
    RECT workArea{};
    int frameWidth = 0;
    int frameHeight = 0;

    int maxWidth() const { return workArea.right - workArea.left - frameWidth; }
    int maxHeight() const { return workArea.bottom - workArea.top - frameHeight; }
};

WindowBounds windowBounds() {
    const auto *window = CC_GET_MAIN_SYSTEM_WINDOW();
    if (!window) return {};

    const auto handle = reinterpret_cast<HWND>(window->getWindowHandle());
    MONITORINFO monitor{};
    monitor.cbSize = sizeof(monitor);
    RECT frame{};
    if (!GetMonitorInfoW(MonitorFromWindow(handle, MONITOR_DEFAULTTONEAREST), &monitor) ||
        !AdjustWindowRectExForDpi(&frame, static_cast<DWORD>(GetWindowLongPtrW(handle, GWL_STYLE)), FALSE,
                                 static_cast<DWORD>(GetWindowLongPtrW(handle, GWL_EXSTYLE)),
                                 GetDpiForWindow(handle))) {
        return {};
    }

    return {handle, monitor.rcWork, frame.right - frame.left, frame.bottom - frame.top};
}

bool getWindowResolutionLimit(se::State &state) {
    const auto bounds = windowBounds();
    if (!bounds.handle) {
        state.rval().setNull();
        return true;
    }

    se::HandleObject size(se::Object::createPlainObject());
    size->setProperty("width", se::Value(bounds.maxWidth()));
    size->setProperty("height", se::Value(bounds.maxHeight()));
    state.rval().setObject(size);
    return true;
}
SE_BIND_FUNC(getWindowResolutionLimit)

bool setWindowResolution(se::State &state) {
    state.rval().setBoolean(false);
    const auto &args = state.args();
    if (args.size() != 2 || !args[0].isNumber() || !args[1].isNumber()) return true;

    const double width = args[0].toDouble();
    const double height = args[1].toDouble();
    const auto bounds = windowBounds();
    if (!bounds.handle || !(width >= 1 && width <= bounds.maxWidth() && height >= 1 && height <= bounds.maxHeight())) {
        return true;
    }

    if (IsZoomed(bounds.handle)) ShowWindow(bounds.handle, SW_RESTORE);
    const int clientWidth = static_cast<int>(width);
    const int clientHeight = static_cast<int>(height);
    const int left = bounds.workArea.left + (bounds.maxWidth() - clientWidth) / 2;
    const int top = bounds.workArea.top + (bounds.maxHeight() - clientHeight) / 2;
    state.rval().setBoolean(SetWindowPos(bounds.handle, nullptr, left, top,
                                         clientWidth + bounds.frameWidth, clientHeight + bounds.frameHeight,
                                         SWP_NOZORDER | SWP_NOACTIVATE) != FALSE);
    return true;
}
SE_BIND_FUNC(setWindowResolution)

bool registerDisplay(se::Object *global) {
    return global->defineFunction("theEndWindowResolutionLimit", _SE(getWindowResolutionLimit)) &&
           global->defineFunction("theEndSetWindowResolution", _SE(setWindowResolution));
}
} // namespace

void registerWindowsDisplay() {
    se::ScriptEngine::getInstance()->addRegisterCallback(registerDisplay);
}
