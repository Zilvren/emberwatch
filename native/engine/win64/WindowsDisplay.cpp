#include <Windows.h>
#include "application/ApplicationManager.h"
#include "bindings/jswrapper/SeApi.h"
#include "platform/BasePlatform.h"
#include "platform/interfaces/modules/ISystemWindow.h"
#include "platform/interfaces/modules/ISystemWindowManager.h"

namespace {
constexpr LONG_PTR kWindowedChromeMask =
    WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU | WS_BORDER | WS_DLGFRAME;
constexpr LONG_PTR kWindowedExChromeMask =
    WS_EX_DLGMODALFRAME | WS_EX_CLIENTEDGE | WS_EX_STATICEDGE | WS_EX_WINDOWEDGE;

struct SavedWindowStyle {
    HWND handle = nullptr;
    LONG_PTR style = 0;
    LONG_PTR exStyle = 0;
};

SavedWindowStyle gSavedStyle;

struct WindowBounds {
    HWND handle = nullptr;
    RECT monitorArea{};
    RECT workArea{};
    int frameWidth = 0;
    int frameHeight = 0;
    int refreshRate = 0;

    int monitorWidth() const { return monitorArea.right - monitorArea.left; }
    int monitorHeight() const { return monitorArea.bottom - monitorArea.top; }
    int maxWindowedWidth() const { return workArea.right - workArea.left - frameWidth; }
    int maxWindowedHeight() const { return workArea.bottom - workArea.top - frameHeight; }
};

void captureWindowedStyle(HWND handle) {
    if (gSavedStyle.handle == handle) return;
    gSavedStyle = {
        handle,
        GetWindowLongPtrW(handle, GWL_STYLE),
        GetWindowLongPtrW(handle, GWL_EXSTYLE),
    };
}

WindowBounds windowBounds() {
    const auto *window = CC_GET_MAIN_SYSTEM_WINDOW();
    if (!window) return {};

    const auto handle = reinterpret_cast<HWND>(window->getWindowHandle());
    if (!handle) return {};
    captureWindowedStyle(handle);

    MONITORINFOEXW monitor{};
    monitor.cbSize = sizeof(monitor);
    RECT frame{};
    if (!GetMonitorInfoW(MonitorFromWindow(handle, MONITOR_DEFAULTTONEAREST), &monitor) ||
        !AdjustWindowRectExForDpi(&frame, static_cast<DWORD>(gSavedStyle.style), FALSE,
                                 static_cast<DWORD>(gSavedStyle.exStyle),
                                 GetDpiForWindow(handle))) {
        return {};
    }

    int refreshRate = 0;
    DEVMODEW mode{};
    mode.dmSize = sizeof(mode);
    if (EnumDisplaySettingsW(monitor.szDevice, ENUM_CURRENT_SETTINGS, &mode) && mode.dmDisplayFrequency > 1) {
        refreshRate = static_cast<int>(mode.dmDisplayFrequency);
    }

    return {
        handle,
        monitor.rcMonitor,
        monitor.rcWork,
        frame.right - frame.left,
        frame.bottom - frame.top,
        refreshRate,
    };
}

bool getWindowResolutionLimit(se::State &state) {
    const auto bounds = windowBounds();
    if (!bounds.handle) {
        state.rval().setNull();
        return true;
    }

    se::HandleObject size(se::Object::createPlainObject());
    size->setProperty("width", se::Value(bounds.monitorWidth()));
    size->setProperty("height", se::Value(bounds.monitorHeight()));
    state.rval().setObject(size);
    return true;
}
SE_BIND_FUNC(getWindowResolutionLimit)

bool getMonitorRefreshRate(se::State &state) {
    const auto bounds = windowBounds();
    state.rval().setInt32(bounds.handle ? bounds.refreshRate : 0);
    return true;
}
SE_BIND_FUNC(getMonitorRefreshRate)

bool isWindowBorderless(se::State &state) {
    const auto *window = CC_GET_MAIN_SYSTEM_WINDOW();
    if (!window) {
        state.rval().setBoolean(false);
        return true;
    }
    const auto handle = reinterpret_cast<HWND>(window->getWindowHandle());
    const bool borderless = handle != nullptr && (GetWindowLongPtrW(handle, GWL_STYLE) & WS_CAPTION) == 0;
    state.rval().setBoolean(borderless);
    return true;
}
SE_BIND_FUNC(isWindowBorderless)

bool setWindowResolution(se::State &state) {
    state.rval().setBoolean(false);
    const auto &args = state.args();
    if (args.size() != 2 || !args[0].isNumber() || !args[1].isNumber()) return true;

    const double width = args[0].toDouble();
    const double height = args[1].toDouble();
    auto bounds = windowBounds();
    if (!bounds.handle ||
        !(width >= 1 && width <= bounds.monitorWidth() && height >= 1 && height <= bounds.monitorHeight())) {
        return true;
    }

    if (IsZoomed(bounds.handle)) {
        ShowWindow(bounds.handle, SW_RESTORE);
        bounds = windowBounds();
        if (!bounds.handle) return true;
    }

    const int clientWidth = static_cast<int>(width);
    const int clientHeight = static_cast<int>(height);
    const bool borderless =
        clientWidth > bounds.maxWindowedWidth() || clientHeight > bounds.maxWindowedHeight();

    const LONG_PTR currentStyle = GetWindowLongPtrW(bounds.handle, GWL_STYLE);
    const LONG_PTR currentExStyle = GetWindowLongPtrW(bounds.handle, GWL_EXSTYLE);
    const LONG_PTR visibleBit = currentStyle & WS_VISIBLE;

    const LONG_PTR targetStyle = borderless
        ? ((gSavedStyle.style & ~(kWindowedChromeMask | WS_VISIBLE)) | WS_POPUP | visibleBit)
        : ((gSavedStyle.style & ~WS_VISIBLE) | visibleBit);
    const LONG_PTR targetExStyle = borderless
        ? (gSavedStyle.exStyle & ~kWindowedExChromeMask)
        : gSavedStyle.exStyle;

    UINT flags = SWP_NOACTIVATE;
    if (currentStyle != targetStyle) {
        SetWindowLongPtrW(bounds.handle, GWL_STYLE, targetStyle);
        flags |= SWP_FRAMECHANGED;
    }
    if (currentExStyle != targetExStyle) {
        SetWindowLongPtrW(bounds.handle, GWL_EXSTYLE, targetExStyle);
        flags |= SWP_FRAMECHANGED;
    }

    if (borderless) {
        const int left = bounds.monitorArea.left + (bounds.monitorWidth() - clientWidth) / 2;
        const int top = bounds.monitorArea.top + (bounds.monitorHeight() - clientHeight) / 2;
        state.rval().setBoolean(SetWindowPos(bounds.handle, HWND_TOP, left, top,
                                             clientWidth, clientHeight, flags) != FALSE);
        return true;
    }

    const int left = bounds.workArea.left + (bounds.maxWindowedWidth() - clientWidth) / 2;
    const int top = bounds.workArea.top + (bounds.maxWindowedHeight() - clientHeight) / 2;
    state.rval().setBoolean(SetWindowPos(bounds.handle, nullptr, left, top,
                                         clientWidth + bounds.frameWidth, clientHeight + bounds.frameHeight,
                                         flags | SWP_NOZORDER) != FALSE);
    return true;
}
SE_BIND_FUNC(setWindowResolution)

bool registerDisplay(se::Object *global) {
    return global->defineFunction("theEndWindowResolutionLimit", _SE(getWindowResolutionLimit)) &&
           global->defineFunction("theEndSetWindowResolution", _SE(setWindowResolution)) &&
           global->defineFunction("theEndMonitorRefreshRate", _SE(getMonitorRefreshRate)) &&
           global->defineFunction("theEndWindowIsBorderless", _SE(isWindowBorderless));
}
} // namespace

void registerWindowsDisplay() {
    se::ScriptEngine::getInstance()->addRegisterCallback(registerDisplay);
}
