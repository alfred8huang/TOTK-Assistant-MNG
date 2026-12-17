import Foundation
import CryptoKit

enum Paths {
    #if TOTK_NS2
    static let assistantFolder = "HyruleCompanionNS2"
    static let gameFolder = "TOTK2"
    #else
    static let assistantFolder = "HyruleCompanion"
    static let gameFolder = "TOTK"
    #endif
    static let home = FileManager.default.homeDirectoryForCurrentUser
    // Test builds include this resource; release builds use the existing user profile.
    static let testRoot: URL? = {
        guard let u = Bundle.main.url(forResource: "wish-test-root", withExtension: "txt"),
              let s = try? String(contentsOf: u, encoding: .utf8) else { return nil }
        let p = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return p.isEmpty ? nil : URL(fileURLWithPath: p, isDirectory: true)
    }()
    static let support = testRoot?.appendingPathComponent("assistant-support", isDirectory: true)
        ?? home.appendingPathComponent("Library/Application Support/" + assistantFolder, isDirectory: true)
    static let runtime = support.appendingPathComponent("runtime", isDirectory: true)
    static let gameSupport = testRoot
        ?? home.appendingPathComponent("Library/Application Support/MacNativeGames/" + gameFolder, isDirectory: true)
    static let defaultSaves = gameSupport.appendingPathComponent("profile/save", isDirectory: true)
    static var resources: URL { Bundle.main.resourceURL! }
    /// 开发模式:设置环境变量 TOTK_WEB_DIR 指向源码里的 web 文件夹,改网页后只需在助手里按 ⌘R,不用重新编译
    static var web: URL {
        if let d = ProcessInfo.processInfo.environment["TOTK_WEB_DIR"], !d.isEmpty,
           FileManager.default.fileExists(atPath: d + "/index.html") {
            return URL(fileURLWithPath: d, isDirectory: true)
        }
        return resources.appendingPathComponent("web", isDirectory: true)
    }
    static var dylib: URL { resources.appendingPathComponent("position-reader.dylib") }
    static var visuals: URL { resources.appendingPathComponent("CompanionVisuals.dylib") }
    static let gameBinaryRel = "Contents/Resources/totk/build/totk-native"
    /// 合二为一:游戏本体就是助手所在的这个 app,不再有“游戏位置”。
    static let defaultGame = Bundle.main.bundleURL
}

private let logLock = NSLock()
func log(_ s: String) {
    logLock.lock()
    defer { logLock.unlock() }
    let line = "\(ISO8601DateFormatter().string(from: Date())) \(s)\n"
    let url = Paths.support.appendingPathComponent("companion.log")
    try? FileManager.default.createDirectory(at: Paths.support, withIntermediateDirectories: true)
    if let h = try? FileHandle(forWritingTo: url) {
        h.seekToEndOfFile(); h.write(Data(line.utf8)); try? h.close()
    } else {
        try? Data(line.utf8).write(to: url)
    }
}

func writeAtomic(_ data: Data, to url: URL) throws {
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let tmp = url.deletingLastPathComponent().appendingPathComponent(".\(url.lastPathComponent).\(UUID().uuidString.prefix(8)).tmp")
    try data.write(to: tmp)
    if FileManager.default.fileExists(atPath: url.path) {
        _ = try FileManager.default.replaceItemAt(url, withItemAt: tmp)
    } else {
        try FileManager.default.moveItem(at: tmp, to: url)
    }
}

func writeAtomic(_ text: String, to url: URL) throws { try writeAtomic(Data(text.utf8), to: url) }

func jsonData(_ obj: Any) -> Data {
    (try? JSONSerialization.data(withJSONObject: obj, options: [.sortedKeys])) ?? Data("{}".utf8)
}

func readJSON(_ url: URL) -> Any? {
    guard let d = try? Data(contentsOf: url) else { return nil }
    return try? JSONSerialization.jsonObject(with: d)
}

struct UserError: Error { let message: String; init(_ m: String) { message = m } }

func sha256Hex(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }

/// 大文件分块计算，避免整个游戏程序读进内存。
func sha256Hex(_ url: URL) -> String {
    guard let h = try? FileHandle(forReadingFrom: url) else { return "" }
    defer { try? h.close() }
    var hasher = SHA256()
    while let chunk = try? h.read(upToCount: 4 << 20), !chunk.isEmpty { hasher.update(data: chunk) }
    return hasher.finalize().map { String(format: "%02x", $0) }.joined()
}

/// 助手自己的设置（config.json）。
final class Config {
    static let shared = Config()
    private let lock = NSLock()
    private var values: [String: Any]
    private let url = Paths.support.appendingPathComponent("config.json")

    private init() {
        values = readJSON(Paths.support.appendingPathComponent("config.json")) as? [String: Any] ?? [:]
    }

    func get(_ key: String) -> Any? { lock.lock(); defer { lock.unlock() }; return values[key] }

    func set(_ key: String, _ value: Any?) {
        lock.lock()
        if let value { values[key] = value } else { values.removeValue(forKey: key) }
        let snapshot = values
        lock.unlock()
        try? writeAtomic(jsonData(snapshot), to: url)
    }

    var gamePath: URL { Paths.defaultGame }
    var gameFound: Bool { FileManager.default.isExecutableFile(atPath: gamePath.appendingPathComponent(Paths.gameBinaryRel).path) }

    var saveDirectory: URL {
        if let p = self.get("save_directory") as? String, !p.isEmpty { return URL(fileURLWithPath: p) }
        return Paths.defaultSaves
    }
    var saveFile: URL? {
        if let p = self.get("save_file") as? String, !p.isEmpty, FileManager.default.fileExists(atPath: p) { return URL(fileURLWithPath: p) }
        let fm = FileManager.default
        guard let slots = try? fm.contentsOfDirectory(at: saveDirectory, includingPropertiesForKeys: [.contentModificationDateKey]) else { return nil }
        let candidates = slots.map { $0.appendingPathComponent("progress.sav") }.filter { fm.fileExists(atPath: $0.path) }
        return candidates.max { a, b in
            let da = (try? a.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            let db = (try? b.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast
            return da < db
        }
    }

    /// 离线资源默认跟随游戏所在的磁盘。
    var resourcesDirectory: URL {
        if let p = self.get("resources_path") as? String, !p.isEmpty { return URL(fileURLWithPath: p) }
        let game = gamePath.standardizedFileURL.path
        if game.hasPrefix("/Volumes/") {
            let parts = game.split(separator: "/")
            if parts.count >= 2 { return URL(fileURLWithPath: "/Volumes/\(parts[1])/王国之泪助手资源") }
        }
        return Paths.support.appendingPathComponent("offline", isDirectory: true)
    }

    /// 游戏程序的预期哈希。为空表示不限制（每次重新构建游戏后由用户在助手中确认）。
    var expectedGameHash: String { "" }   // 游戏已内置在本 app 内,不再需要“确认这是我的游戏”
}

/// 启动设置：分辨率、帧率、语言。每次启动时以环境变量传给游戏。
enum GameSettings {
    static let resolutions = ["1280x720", "1600x900", "1920x1080", "2560x1440"]
    static let fpsValues = ["30", "40", "60", "90", "120"]
    static let fpsLockValues = ["auto", "0", "30", "40", "60"]   // auto 保留游戏设置，0 关闭锁帧
    static let languages = ["zh-Hans", "zh-Hant", "en-US", "ja", "ko", "fr", "de", "es", "it", "nl", "ru", "pt-BR"]
    static let defaults = ["resolution": "1920x1080", "fps": "60", "fpslock": "auto", "language": "zh-Hans"]

    static func load() -> [String: String] {
        var s = defaults
        if let saved = Config.shared.get("settings") as? [String: String] {
            for (k, v) in saved where valid(k, v) { s[k] = v }
        }
        return s
    }

    static func save(_ input: [String: Any]) throws {
        var s = load()
        for key in ["resolution", "fps", "fpslock", "language"] {
            guard let v = input[key] as? String else { continue }
            guard valid(key, v) else { throw UserError("设置无效：\(key)") }
            s[key] = v
        }
        Config.shared.set("settings", s)
    }

    private static func valid(_ key: String, _ value: String) -> Bool {
        switch key {
        case "resolution": return resolutions.contains(value)
        case "fps": return fpsValues.contains(value)
        case "fpslock": return fpsLockValues.contains(value)
        case "language": return languages.contains(value)
        default: return false
        }
    }
}
