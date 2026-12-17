import Foundation
import CryptoKit

/// 向女神许愿：读取物品目录，经现有命令通道请游戏组件生成一件物品，并确认它真的出现。
/// 组件侧约定见 tools/wish/许愿协议.md。
final class Wish {
    static let shared = Wish()
    struct Item { let actor: String; let name: String; let spawnable: Bool; let reason: String; let delivery: String }

    private let lock = NSLock()
    private var lastSent: TimeInterval = 0
    private var cached: (items: [Item], hash: String)?

    /// 目录与哈希（SHA-256(actor 以换行连接) 的前 8 字节，十六进制）。
    func catalog() throws -> (items: [Item], hash: String) {
        lock.lock(); defer { lock.unlock() }
        if let cached { return cached }
        let url = Paths.web.appendingPathComponent("assets/wish-catalog.json")
        guard let data = try? Data(contentsOf: url),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let raw = root["items"] as? [[String: Any]], !raw.isEmpty else { throw UserError("许愿目录读取失败") }
        var items: [Item] = []
        var seen = Set<String>()
        for entry in raw {
            guard let actor = entry["actor"] as? String, let name = entry["name"] as? String,
                  actor.range(of: "^[A-Za-z0-9_]{1,64}$", options: .regularExpression) != nil,
                  seen.insert(actor).inserted else { throw UserError("许愿目录格式有误") }
            items.append(Item(actor: actor, name: name, spawnable: entry["spawnable"] as? Bool ?? false, reason: entry["spawn_reason"] as? String ?? "此物品尚不支持生成", delivery: entry["delivery"] as? String ?? "item"))
        }
        let digest = SHA256.hash(data: Data(items.map { $0.actor }.joined(separator: "\n").utf8))
        let hash = digest.prefix(8).map { String(format: "%02x", $0) }.joined()
        cached = (items, hash)
        return (items, hash)
    }


    /// 供界面显示：把物品名统一成简体（社区中文表里繁简混杂）。只改 name，不改 actor，所以目录哈希不变。
    private var displayCache: Data?
    func displayCatalog() -> Data {
        lock.lock()
        if let d = displayCache { lock.unlock(); return d }
        lock.unlock()
        let url = Paths.web.appendingPathComponent("assets/wish-catalog.json")
        guard let data = try? Data(contentsOf: url) else { return Data() }
        guard var root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let raw = root["items"] as? [[String: Any]] else { return data }
        var out: [[String: Any]] = []
        for var entry in raw {
            if let name = entry["name"] as? String {
                let m = NSMutableString(string: name)
                CFStringTransform(m as CFMutableString, nil, "Hant-Hans" as CFString, false)
                entry["name"] = m as String
            }
            out.append(entry)
        }
        root["items"] = out
        guard let result = try? JSONSerialization.data(withJSONObject: root) else { return data }
        lock.lock(); displayCache = result; lock.unlock()
        return result
    }

    func info() -> [String: Any] {
        guard let current = try? catalog() else { return ["available": false] }
        return ["available": true, "count": current.items.count, "supported": current.items.filter { $0.spawnable }.count, "catalog": current.hash]
    }

    /// 许愿一次。命令未被游戏确认时由 Game.command 抛错——结果未知，不重试。
    func grant(_ index: Int) throws -> [String: Any] {
        let (items, hash) = try catalog()
        guard items.indices.contains(index) else { throw UserError("请从列表里选择物品") }
        guard items[index].spawnable else { throw UserError(items[index].reason) }
        let state = Game.shared.readState()
        guard state["status"] as? String == "live" else { throw UserError("请先在游戏里读取存档") }
        guard (state["capabilities"] as? [String: Any])?["spawn"] as? Bool == true else {
            throw UserError("当前游戏组件还不支持许愿，需要先更新组件")
        }
        let before = state["spawn"] as? [String: Any] ?? [:]
        guard before["catalog"] as? String == hash else { throw UserError("助手和游戏组件的物品目录不一致，请同时更新两者") }
        let previousSerial = (before["serial"] as? NSNumber)?.intValue ?? 0

        lock.lock()
        let now = Date().timeIntervalSince1970
        if now - lastSent < 1 { lock.unlock(); throw UserError("女神还在准备上一份，稍等一秒") }
        lastSent = now
        lock.unlock()

        let result = try Game.shared.command("spawn", [index, hash])
        var spawn = (result["state"] as? [String: Any])?["spawn"] as? [String: Any] ?? [:]
        let serial = (spawn["serial"] as? NSNumber)?.intValue ?? -1
        guard spawn["accepted"] as? Bool == true, (spawn["index"] as? NSNumber)?.intValue == index, serial > previousSerial else {
            throw UserError("游戏没有受理这次许愿")
        }
        log("wish \(items[index].actor) serial \(serial)")

        // 受理 ≠ 生成：等组件确认场景里出现了这件物品。
        let deadline = Date().addingTimeInterval(3)
        while true {
            if spawn["created"] as? Bool == true, (spawn["index"] as? NSNumber)?.intValue == index {
                return ["status": "granted", "item": items[index].name, "delivery": items[index].delivery, "position": spawn["position"] ?? NSNull()]
            }
            if Date() >= deadline { break }
            Thread.sleep(forTimeInterval: 0.15)
            spawn = Game.shared.readState()["spawn"] as? [String: Any] ?? [:]
            if (spawn["serial"] as? NSNumber)?.intValue != serial { break }
        }
        return ["status": "unconfirmed", "item": items[index].name]
    }
}
