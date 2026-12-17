import Foundation
import CoreImage
import AppKit

enum QR {
    /// 生成访问地址的二维码 PNG（放大到约 300px，像素清晰）。
    static func png(_ text: String) -> Data? {
        guard let f = CIFilter(name: "CIQRCodeGenerator") else { return nil }
        f.setValue(Data(text.utf8), forKey: "inputMessage")
        f.setValue("M", forKey: "inputCorrectionLevel")
        guard let img = f.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)) else { return nil }
        let rep = NSBitmapImageRep(ciImage: img)
        return rep.representation(using: .png, properties: [:])
    }
}
