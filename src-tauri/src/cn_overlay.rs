//! Champ-select floating skin picker window, docked beside the League client.
//!
//! Shown automatically when champ select opens, positioned
//! next to the League client window on the configured side, and hidden as soon
//! as champ select ends or the game starts.

use parking_lot::Mutex;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

use crate::state::{CnOverlayAlign, CnOverlaySide, SettingsState};

const OVERLAY_LABEL: &str = "cn-overlay";
const OVERLAY_WIDTH: f64 = 760.0;
const OVERLAY_HEIGHT: f64 = 936.0;
const EXTRA_HEIGHT_LOGICAL: f64 = 176.0;
const DOCK_GAP_LOGICAL: f64 = 8.0;
const MAYHEM_HEIGHT_REDUCTION: f64 = 48.0;
const MAYHEM_QUEUES: &[u32] = &include!("../mayhem-queues.json");

#[derive(Default)]
pub struct CnOverlayState {
    inner: Mutex<OverlayTracker>,
}

#[derive(Default)]
struct OverlayTracker {
    visible: bool,
    dismissed: bool,
    mayhem: bool,
    last_client_rect: Option<(i32, i32, i32, i32)>,
    last_side: Option<CnOverlaySide>,
    last_align: Option<CnOverlayAlign>,
}

/// Synchronize the overlay visibility and position with the draft.
pub fn sync(app_handle: &AppHandle, in_select: bool, queue_id: Option<u32>) {
    let (side, align) = {
        let settings = app_handle.state::<SettingsState>();
        let guard = settings.0.lock();
        (guard.cn_overlay_side, guard.cn_overlay_align)
    };

    let overlay_state = app_handle.state::<CnOverlayState>();
    let mut tracker = overlay_state.inner.lock();

    let mayhem = queue_id.is_some_and(|id| MAYHEM_QUEUES.contains(&id));
    let mode_changed = tracker.mayhem != mayhem;
    tracker.mayhem = mayhem;

    if !in_select {
        tracker.dismissed = false;
        tracker.last_client_rect = None;
        if tracker.visible {
            tracker.visible = false;
            if let Some(window) = app_handle.get_webview_window(OVERLAY_LABEL) {
                let _ = window.hide();
            }
        }
        return;
    }

    if tracker.dismissed {
        return;
    }

    let needs_show = !tracker.visible;
    let client_rect = find_league_client_rect();
    let needs_reposition = needs_show
        || mode_changed
        || tracker.last_side != Some(side)
        || tracker.last_align != Some(align)
        || (client_rect.is_some() && client_rect != tracker.last_client_rect);

    tracker.visible = true;
    tracker.last_side = Some(side);
    tracker.last_align = Some(align);
    if client_rect.is_some() {
        tracker.last_client_rect = client_rect;
    }
    drop(tracker);

    let handle = app_handle.clone();
    let _ = app_handle.run_on_main_thread(move || {
        let Some(window) = ensure_window(&handle, mayhem) else {
            return;
        };

        if needs_reposition {
            if let Some(rect) = client_rect {
                dock_beside_rect(&window, rect, side, align, mayhem);
            }
        }

        if needs_show {
            let _ = window.show();
        }
    });
}

/// Mark the overlay as dismissed for the remainder of the current champ-select
/// session so it does not immediately pop back up on the next poll.
pub fn dismiss(app_handle: &AppHandle) {
    let overlay_state = app_handle.state::<CnOverlayState>();
    let mut tracker = overlay_state.inner.lock();
    tracker.dismissed = true;
    tracker.visible = false;
    drop(tracker);

    if let Some(window) = app_handle.get_webview_window(OVERLAY_LABEL) {
        let _ = window.hide();
    }
}

/// Re-open the overlay if the user dismissed it during the current champ select.
pub fn reveal(app_handle: &AppHandle) {
    let (side, align) = {
        let settings = app_handle.state::<SettingsState>();
        let guard = settings.0.lock();
        (guard.cn_overlay_side, guard.cn_overlay_align)
    };

    let overlay_state = app_handle.state::<CnOverlayState>();
    let mut tracker = overlay_state.inner.lock();
    tracker.dismissed = false;
    let mayhem = tracker.mayhem;
    let client_rect = find_league_client_rect();
    tracker.visible = true;
    tracker.last_side = Some(side);
    tracker.last_align = Some(align);
    if client_rect.is_some() {
        tracker.last_client_rect = client_rect;
    }
    drop(tracker);

    let handle = app_handle.clone();
    let _ = app_handle.run_on_main_thread(move || {
        let Some(window) = ensure_window(&handle, mayhem) else {
            return;
        };
        if let Some(rect) = client_rect {
            dock_beside_rect(&window, rect, side, align, mayhem);
        }
        let _ = window.show();
        let _ = window.set_focus();
    });
}

fn ensure_window(app_handle: &AppHandle, mayhem: bool) -> Option<WebviewWindow> {
    if let Some(existing) = app_handle.get_webview_window(OVERLAY_LABEL) {
        return Some(existing);
    }

    let height = overlay_height(OVERLAY_HEIGHT, mayhem);
    let window = WebviewWindowBuilder::new(
        app_handle,
        OVERLAY_LABEL,
        WebviewUrl::App("cn-overlay".into()),
    )
    .title("VinciSkin")
    .inner_size(OVERLAY_WIDTH, height)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .min_inner_size(360.0, 340.0)
    .resizable(true)
    .visible(false)
    .build()
    .map_err(|error| tracing::warn!("failed to build cn-overlay window: {error}"))
    .ok()?;

    let handle = app_handle.clone();
    window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            dismiss(&handle);
        }
    });

    Some(window)
}

fn overlay_height(regular: f64, mayhem: bool) -> f64 {
    if mayhem {
        regular - MAYHEM_HEIGHT_REDUCTION
    } else {
        regular
    }
}

fn dock_beside_rect(
    window: &WebviewWindow,
    rect: (i32, i32, i32, i32),
    side: CnOverlaySide,
    align: CnOverlayAlign,
    mayhem: bool,
) {
    let (left, top, right, bottom) = rect;
    let center_x = (left + right) / 2;
    let center_y = (top + bottom) / 2;

    let monitor = window
        .available_monitors()
        .ok()
        .and_then(|monitors| {
            monitors.into_iter().find(|m| {
                let pos = m.position();
                let size = m.size();
                center_x >= pos.x
                    && center_x < pos.x + size.width as i32
                    && center_y >= pos.y
                    && center_y < pos.y + size.height as i32
            })
        })
        .or_else(|| window.primary_monitor().ok().flatten());

    let scale = monitor
        .as_ref()
        .map(|m| m.scale_factor())
        .unwrap_or_else(|| window.scale_factor().unwrap_or(1.0));

    let current_scale = window.scale_factor().unwrap_or(scale);
    let logical_width = window
        .inner_size()
        .map_or(OVERLAY_WIDTH, |size| f64::from(size.width) / current_scale);
    let width = (logical_width * scale).round() as i32;
    let gap = (DOCK_GAP_LOGICAL * scale).round() as i32;

    let (mon_left, mon_top, mon_right, mon_bottom) = match monitor {
        Some(m) => {
            let area = m.work_area();
            let pos = area.position;
            let size = area.size;
            (
                pos.x,
                pos.y,
                pos.x + size.width as i32,
                pos.y + size.height as i32,
            )
        }
        None => (0, 0, i32::MAX / 2, i32::MAX / 2),
    };

    let extra = overlay_height(EXTRA_HEIGHT_LOGICAL, mayhem);
    let height = (bottom - top + (extra * scale).round() as i32)
        .min(mon_bottom - mon_top)
        .max(1);
    let right_x = right + gap;
    let left_x = left - gap - width;

    let x = match side {
        CnOverlaySide::Right => {
            if right_x + width <= mon_right {
                right_x
            } else if left_x >= mon_left {
                left_x
            } else {
                (mon_right - width).max(mon_left)
            }
        }
        CnOverlaySide::Left => {
            if left_x >= mon_left {
                left_x
            } else if right_x + width <= mon_right {
                right_x
            } else {
                mon_left
            }
        }
    };

    let max_y = (mon_bottom - height).max(mon_top);
    let target_y = match align {
        CnOverlayAlign::Top => top,
        CnOverlayAlign::Bottom => bottom - height,
    };
    let y = target_y.clamp(mon_top, max_y);

    let _ = window.set_position(PhysicalPosition::new(x, y));

    let target_size = PhysicalSize::new(width as u32, height as u32);
    if window.inner_size().ok() != Some(target_size) {
        let _ = window.set_size(target_size);
    }
}

#[cfg(windows)]
fn find_league_client_rect() -> Option<(i32, i32, i32, i32)> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        FindWindowW, GetWindowRect, IsIconic, IsWindowVisible,
    };

    fn wide(text: &str) -> Vec<u16> {
        OsStr::new(text)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    let class = wide("RCLIENT");
    let title = wide("League of Legends");
    let mut hwnd = unsafe { FindWindowW(class.as_ptr(), title.as_ptr()) };
    if hwnd.is_null() {
        hwnd = unsafe { FindWindowW(class.as_ptr(), std::ptr::null()) };
    }
    if hwnd.is_null() || unsafe { IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 } {
        return None;
    }

    let mut rect: RECT = unsafe { std::mem::zeroed() };
    if unsafe { GetWindowRect(hwnd, &mut rect) } == 0 {
        return None;
    }

    if rect.right <= rect.left || rect.bottom <= rect.top {
        return None;
    }

    Some((rect.left, rect.top, rect.right, rect.bottom))
}

#[cfg(not(windows))]
fn find_league_client_rect() -> Option<(i32, i32, i32, i32)> {
    None
}
