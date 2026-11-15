// Makes a QR code as a crisp SVG with macOS's built-in generator (Core Image), and checks it scans.
// Usage: swift scripts/qr.swift https://thedentaldesk.app out.svg
import CoreImage
import Foundation

let args = CommandLine.arguments
guard args.count == 3 else { fatalError("usage: qr.swift <text> <out.svg>") }
let text = args[1]
let out = args[2]

let filter = CIFilter(name: "CIQRCodeGenerator")!
filter.setValue(text.data(using: .utf8), forKey: "inputMessage")
filter.setValue("H", forKey: "inputCorrectionLevel") // survives scratches and folds
let image = filter.outputImage!

// one pixel per module; Core Image adds a 1-module white border we trim off
let ctx = CIContext()
let w = Int(image.extent.width), h = Int(image.extent.height)
var pixels = [UInt8](repeating: 0, count: w * h * 4)
ctx.render(image, toBitmap: &pixels, rowBytes: w * 4, bounds: image.extent, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
let border = 1
let n = w - 2 * border

var path = ""
for y in 0..<n {
  for x in 0..<n {
    // Core Image's bitmap rows run top to bottom here
    let i = ((y + border) * w + (x + border)) * 4
    if pixels[i] < 128 { path += "M\(x) \(y)h1v1h-1z" }
  }
}
let svg = """
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 \(n) \(n)" shape-rendering="crispEdges"><path fill="#2B2723" d="\(path)"/></svg>
"""
try! svg.write(toFile: out, atomically: true, encoding: .utf8)

// read it back with the system's QR reader to be sure it works
let big = image.transformed(by: CGAffineTransform(scaleX: 12, y: 12))
let detector = CIDetector(ofType: CIDetectorTypeQRCode, context: ctx, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])!
let found = detector.features(in: big).compactMap { ($0 as? CIQRCodeFeature)?.messageString }
print("modules: \(n)x\(n)  scans as: \(found.first ?? "NOTHING")")
