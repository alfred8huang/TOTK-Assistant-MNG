import Foundation

/// 记住玩家开启过的金手指和控制台里的锁定，游戏每次读档后自动恢复一次。
/// 只恢复“开启”的项目；玩家关掉某项时同样会被记住，下次不再恢复。
/// 心心、体力、卢比等具体数值不恢复，只恢复“锁定”状态。
final class Restore {
    static let shared = Restore()
    private let lock = NSLock()
    private let queue = DispatchQueue(label: "companion.restore")
    private var timer: DispatchSourceTimer?
    // Only accessed on queue. A scene change can occur between two timer ticks.
    private var session = ""
    private var attempts = 0
    private var liveSince: TimeInterval = 0
    private static let lockIndex = ["life": 0, "max_life": 1, "stamina": 2, "rupees": 3, "arrows": 4]

    // MARK: 记住
    private func update(_ change: (inout [String: Any]) -> Void) {
        lock.lock(); defer { lock.unlock() }
        var all = Config.shared.get("restore") as? [String: Any] ?? [:]
        change(&all)
        Config.shared.set("restore", all)
    }

    func rememberCheat(_ name: String, index: Int, on: Bool) {
        guard !name.isEmpty else { return }
        update { all in
            var c = all["cheats"] as? [String: Any] ?? [:]
            c.removeValue(forKey: name)
            let key = "\(index):\(name)"
            if on { c[key] = true } else { c.removeValue(forKey: key) }
            all["cheats"] = c
        }
    }

    func rememberLock(_ field: String, on: Bool) {
        guard Restore.lockIndex[field] != nil else { return }
        update { all in
            var l = all["locks"] as? [String: Any] ?? [:]
            if on { l[field] = true } else { l.removeValue(forKey: field) }
            all["locks"] = l
        }
    }

    func rememberWeather(_ id: Int, locked: Bool) {
        update { all in
            if locked && id != 99 { all["weather"] = ["id": id, "locked": true] as [String: Any] }
            else { all.removeValue(forKey: "weather") }
        }
    }

    // MARK: 恢复
    func start() {
        let t = DispatchSource.makeTimerSource(queue: queue)
        t.schedule(deadline: .now() + 2, repeating: 2)
        t.setEventHandler { [weak self] in self?.tick() }
        t.resume()
        timer = t
    }

    private func tick() {
        let s = Game.shared.readState()
        let now = ProcessInfo.processInfo.systemUptime
        guard shouldApply(s, now: now) else { return }
        if apply(s) { attempts = 3 }
    }

    func shouldApply(_ s: [String: Any], now: TimeInterval) -> Bool {
        guard s["status"] as? String == "live", let pid = s["pid"] as? Int, pid > 0 else {
            session = ""
            return false
        }
        let key = "\(pid):\(s["scene"] as? Int ?? 0)"
        if key != session { session = key; liveSince = now; attempts = 0 }
        guard attempts < 3, now - liveSince >= 4 else { return false }
        attempts += 1
        return true
    }

    private func apply(_ s: [String: Any]) -> Bool {
        guard let saved = Config.shared.get("restore") as? [String: Any] else { return true }
        var complete = true
        func send(_ kind: String, _ args: [Int]) {
            let current = Game.shared.readState()
            guard current["status"] as? String == "live", current["pid"] as? Int == s["pid"] as? Int,
                  current["scene"] as? Int == s["scene"] as? Int else { complete = false; return }
            do { _ = try Game.shared.command(kind, args) } catch { complete = false }
        }
        let wanted = (saved["cheats"] as? [String: Any] ?? [:]).filter { ($0.value as? Bool) == true }.map { $0.key }.sorted()
        let cheats = s["cheats"] as? [[String: Any]] ?? []
        for name in wanted {
            let matches = cheats.filter { entry in
                guard let label = entry["name"] as? String, let i = entry["index"] as? Int else { return false }
                return name == "\(i):\(label)" || name == label
            }
            guard matches.count == 1, let c = matches.first,
                  let idx = (c["index"] as? NSNumber)?.intValue,
                  (c["on"] as? Bool) != true,
                  !["startup", "restart"].contains(c["mode"] as? String ?? ""),
                  ((c["problem"] as? String) ?? "").isEmpty else { continue }
            send("cheat", [idx, 1])
            Thread.sleep(forTimeInterval: 0.3)
        }

        let lockFields = s["lock_fields"] as? [String]
        let locksNow = s["locks"] as? [NSNumber] ?? []
        let wantedLocks = (saved["locks"] as? [String: Any] ?? [:]).filter { ($0.value as? Bool) == true }.map { $0.key }.sorted()
        for field in wantedLocks {
            guard let i = Restore.lockIndex[field] else { continue }
            guard let lockFields else { complete = false; continue }
            guard lockFields.contains(field),
                  !(locksNow.indices.contains(i) && locksNow[i].boolValue) else { continue }
            send("lock", [i, 1])
            Thread.sleep(forTimeInterval: 0.3)
        }

        if let w = saved["weather"] as? [String: Any], let id = (w["id"] as? NSNumber)?.intValue,
           (w["locked"] as? Bool) == true,
           (0...10).contains(id), s["weather_locked"] as? Bool != true {
            if (s["capabilities"] as? [String: Any])?["weather"] as? Bool == true { send("weather", [id, 1]) }
            else { complete = false }
        }
        return complete
    }
}
