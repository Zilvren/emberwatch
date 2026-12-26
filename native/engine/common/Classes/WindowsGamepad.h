#pragma once

#include "engine/EngineEvents.h"
#include <Windows.h>
#include <Xinput.h>
#include <chrono>

#pragma comment(lib, "Xinput9_1_0.lib")

// Pink 4 beta's Win32 platform does not feed the engine's controller bus.
class WindowsGamepad {
    using Clock = std::chrono::steady_clock;
    struct Slot {
        bool connected = false;
        DWORD packet = 0;
        Clock::time_point probe{};
    };
    Slot slots[XUSER_MAX_COUNT]{};
    cc::events::BeforeTick::Listener tick;
    bool foreground = false;

    static std::unique_ptr<cc::ControllerInfo> translate(DWORD index, const XINPUT_GAMEPAD &pad) {
        using Key = cc::StickKeyCode;
        using Axis = cc::StickAxisCode;
        auto info = std::make_unique<cc::ControllerInfo>();
        info->napdId = static_cast<int>(index);
        const auto down = [&](WORD mask) { return (pad.wButtons & mask) != 0; };
        // The engine PAL names A/B and X/Y by Nintendo position (east/south, north/west).
        info->buttonInfos = {
            {Key::B, down(XINPUT_GAMEPAD_A)}, {Key::A, down(XINPUT_GAMEPAD_B)},
            {Key::Y, down(XINPUT_GAMEPAD_X)}, {Key::X, down(XINPUT_GAMEPAD_Y)},
            {Key::L1, down(XINPUT_GAMEPAD_LEFT_SHOULDER)}, {Key::R1, down(XINPUT_GAMEPAD_RIGHT_SHOULDER)},
            {Key::PLUS, down(XINPUT_GAMEPAD_START)}
        };
        const auto stick = [](SHORT v) { return v / (v < 0 ? 32768.F : 32767.F); };
        info->axisInfos = {
            {Axis::X, float(down(XINPUT_GAMEPAD_DPAD_RIGHT) - down(XINPUT_GAMEPAD_DPAD_LEFT))},
            {Axis::Y, float(down(XINPUT_GAMEPAD_DPAD_UP) - down(XINPUT_GAMEPAD_DPAD_DOWN))},
            {Axis::LEFT_STICK_X, stick(pad.sThumbLX)}, {Axis::LEFT_STICK_Y, stick(pad.sThumbLY)},
            {Axis::RIGHT_STICK_X, stick(pad.sThumbRX)}, {Axis::RIGHT_STICK_Y, stick(pad.sThumbRY)}
        };
        return info;
    }

    void poll() {
        DWORD pid = 0;
        GetWindowThreadProcessId(GetForegroundWindow(), &pid);
        const bool active = pid == GetCurrentProcessId();
        if (!active && !foreground) return;
        foreground = active;
        const auto now = Clock::now();
        cc::ControllerEvent input;
        input.type = cc::ControllerEvent::Type::GAMEPAD;
        for (DWORD i = 0; i < XUSER_MAX_COUNT; ++i) {
            auto &slot = slots[i];
            if (!slot.connected && now < slot.probe) continue;
            XINPUT_STATE state{};
            const bool wasConnected = slot.connected;
            slot.connected = active && XInputGetState(i, &state) == ERROR_SUCCESS;
            if (!slot.connected) slot.probe = now + std::chrono::milliseconds(750);
            if (wasConnected != slot.connected) {
                cc::ControllerChangeEvent change;
                for (DWORD j = 0; j < XUSER_MAX_COUNT; ++j)
                    if (slots[j].connected) change.controllerIds.push_back(j);
                cc::events::ControllerChange::broadcast(change);
            }
            if (slot.connected && (!wasConnected || slot.packet != state.dwPacketNumber)) {
                slot.packet = state.dwPacketNumber;
                input.controllerInfos.push_back(translate(i, state.Gamepad));
            }
        }
        if (!input.controllerInfos.empty()) cc::events::Controller::broadcast(input);
    }

public:
    void start() { tick.bind([this]() { poll(); }); }
};
