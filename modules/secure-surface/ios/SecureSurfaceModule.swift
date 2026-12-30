import ExpoModulesCore
import UIKit
import PhotosUI
import ImageIO
import UniformTypeIdentifiers

/// Keeps secrets off shared surfaces.
///
/// - `setSensitiveString`: writes to the general pasteboard as a local-only
///   item (never synced to other devices through Universal Clipboard) that the
///   system removes once it expires.
/// - `setSecureWindow` / `setRecentsHidden`: Android-only, no-ops here. On iOS
///   the app-switcher snapshot is covered from JS (AppLockGate).
public class SecureSurfaceModule: Module {
  private var pickerDelegate: FeedbackPicker?

  public func definition() -> ModuleDefinition {
    Name("SecureSurface")
    Events("onScreenshot")

    OnStartObserving("onScreenshot") {
      NotificationCenter.default.addObserver(self, selector: #selector(self.didTakeScreenshot),
        name: UIApplication.userDidTakeScreenshotNotification, object: nil)
    }
    OnStopObserving("onScreenshot") {
      NotificationCenter.default.removeObserver(self, name: UIApplication.userDidTakeScreenshotNotification, object: nil)
    }

    AsyncFunction("pickFeedbackImage") { (promise: Promise) in
      guard self.pickerDelegate == nil, let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_FEEDBACK_PICK", "Photo picker unavailable")
        return
      }
      var configuration = PHPickerConfiguration()
      configuration.filter = .images
      configuration.selectionLimit = 1
      let picker = PHPickerViewController(configuration: configuration)
      self.pickerDelegate = FeedbackPicker(promise: promise) { [weak self] in self?.pickerDelegate = nil }
      picker.delegate = self.pickerDelegate
      presenter.present(picker, animated: true)
    }.runOnQueue(.main)

    AsyncFunction("copyFeedbackImage") { (base64: String) -> Bool in
      guard let data = Data(base64Encoded: base64) else { return false }
      UIPasteboard.general.setItems(
        [[UTType.jpeg.identifier: data]],
        options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(120)]
      )
      return true
    }.runOnQueue(.main)

    AsyncFunction("setSecureWindow") { (_: Bool) in
      // Android FLAG_SECURE only.
    }

    AsyncFunction("setRecentsHidden") { (_: Bool) in
      // Android setRecentsScreenshotEnabled only.
    }

    AsyncFunction("setSensitiveString") { (text: String, expireSeconds: Double) -> Bool in
      let seconds = max(1, expireSeconds)
      UIPasteboard.general.setItems(
        [[UTType.utf8PlainText.identifier: text]],
        options: [
          .localOnly: true,
          .expirationDate: Date().addingTimeInterval(seconds)
        ]
      )
      return true
    }.runOnQueue(.main)
  }

  @objc private func didTakeScreenshot(_ notification: Notification) {
    sendEvent("onScreenshot", [:])
  }
}

// The picker grants access to one chosen image. Downsample and encode just its
// pixels so neither the original filename nor metadata travels to the clipboard.
private final class FeedbackPicker: NSObject, PHPickerViewControllerDelegate {
  let promise: Promise
  let finished: () -> Void

  init(promise: Promise, finished: @escaping () -> Void) {
    self.promise = promise
    self.finished = finished
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    finished()
    guard let provider = results.first?.itemProvider else {
      promise.resolve(nil)
      return
    }
    provider.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { [promise] url, _ in
      let options = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 2048
      ] as CFDictionary
      guard let url, let source = CGImageSourceCreateWithURL(url as CFURL, nil),
            let pixels = CGImageSourceCreateThumbnailAtIndex(source, 0, options),
            let data = UIImage(cgImage: pixels).jpegData(compressionQuality: 0.92) else {
        promise.reject("ERR_FEEDBACK_PICK", "Could not read image")
        return
      }
      promise.resolve(data.base64EncodedString())
    }
  }
}
