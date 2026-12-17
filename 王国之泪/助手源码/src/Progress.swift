import Foundation

/// MurmurHash3 (x86, 32 位, seed 0)。《王国之泪》存档用它给变量名和枚举值取键。
enum Murmur3 {
    static func hash32(_ s: String) -> UInt32 {
        let d = Array(s.utf8)
        let n = d.count
        var h: UInt32 = 0
        let c1: UInt32 = 0xcc9e2d51
        let c2: UInt32 = 0x1b873593
        var i = 0
        while i + 4 <= n {
            let b0 = UInt32(d[i])
            let b1 = UInt32(d[i + 1]) << 8
            let b2 = UInt32(d[i + 2]) << 16
            let b3 = UInt32(d[i + 3]) << 24
            var k: UInt32 = b0 | b1 | b2 | b3
            k = k &* c1
            k = (k << 15) | (k >> 17)
            k = k &* c2
            h ^= k
            h = (h << 13) | (h >> 19)
            h = h &* 5 &+ 0xe6546b64
            i += 4
        }
        var k: UInt32 = 0
        let rem = n - i
        if rem >= 3 { k ^= UInt32(d[i + 2]) << 16 }
        if rem >= 2 { k ^= UInt32(d[i + 1]) << 8 }
        if rem >= 1 {
            k ^= UInt32(d[i])
            k = k &* c1
            k = (k << 15) | (k >> 17)
            k = k &* c2
            h ^= k
        }
        h ^= UInt32(truncatingIfNeeded: n)
        h ^= h >> 16
        h = h &* 0x85ebca6b
        h ^= h >> 13
        h = h &* 0xc2b2ae35
        h ^= h >> 16
        return h
    }
}

/// 从 progress.sav 只读取完成状态（神庙、鸟望台、破魔之根、龙之泪、洞窟等），不修改存档。
/// 变量表格式（与存档编辑器一致）：文件头 0x01020304，从 0x28 起每 8 字节一组（键哈希, 值），
/// 遇到 MetaData.SaveTypeHash (0xa3db7114) 结束。克洛格的存档键不是地图编号，暂不自动读取。
final class Progress {
    static func layer(_ elevation: Double) -> String {
        elevation > 1000 ? "sky" : (elevation < -300 ? "depths" : "surface")
    }

    static let shared = Progress()
    private let lock = NSLock()
    private var cachedKey = ""
    private var cached: [String: Any] = [:]
    private var markers: [(id: String, type: String)]?

    static let tableStart = 0x28
    static let tableEndKey: UInt32 = 0xa3db7114
    static let magic: UInt32 = 0x01020304

    /// 读取变量表，失败返回 nil。
    static func table(_ bytes: [UInt8]) -> [UInt32: UInt32]? {
        func u32(_ o: Int) -> UInt32 {
            return UInt32(bytes[o]) | (UInt32(bytes[o + 1]) << 8) | (UInt32(bytes[o + 2]) << 16) | (UInt32(bytes[o + 3]) << 24)
        }
        guard bytes.count >= tableStart + 16, u32(0) == magic else { return nil }
        var t: [UInt32: UInt32] = [:]
        var i = tableStart
        var ended = false
        while i + 8 <= bytes.count {
            let k = u32(i)
            if k == tableEndKey { ended = true; break }
            t[k] = u32(i + 4)
            i += 8
        }
        return ended ? t : nil
    }


    static let hashSavePos: UInt32 = 0xc884818d
    static let hashMaxLife: UInt32 = 0xfbe01da1
    static let hashRupee: UInt32 = 0xa77921d7
    static let hashMaxStamina: UInt32 = 0xf9212c74
    static let hashPlaytime: UInt32 = 0xe573f564

    /// 存档里记录的林克位置与几项数值。位置字段是指针：值为文件内偏移，指向三个 Float（x, 高度, z）。
    static func player(_ bytes: [UInt8], _ t: [UInt32: UInt32]) -> (player: [String: Any], stats: [String: Any]) {
        func u32(_ o: Int) -> UInt32 {
            return UInt32(bytes[o]) | (UInt32(bytes[o + 1]) << 8) | (UInt32(bytes[o + 2]) << 16) | (UInt32(bytes[o + 3]) << 24)
        }
        var player: [String: Any] = [:]
        if let off32 = t[hashSavePos] {
            let off = Int(off32)
            if off > 0, off + 12 <= bytes.count {
                let x = Double(Float(bitPattern: u32(off)))
                let y = Double(Float(bitPattern: u32(off + 4)))
                let z = Double(Float(bitPattern: u32(off + 8)))
                if x.isFinite, y.isFinite, z.isFinite, abs(x) < 20000, abs(z) < 20000, abs(y) < 20000 {
                    let elv = y - 105
                    let layer = Progress.layer(elv)
                    player = ["x": x, "z": z, "lat": -z, "lng": x, "elv": elv, "layer": layer]
                }
            }
        }
        var stats: [String: Any] = [:]
        if let v = t[hashMaxLife] { stats["max_life"] = Int(v) }
        if let v = t[hashRupee] { stats["rupees"] = Int(v) }
        if let v = t[hashMaxStamina] { stats["max_stamina"] = Double(Float(bitPattern: v)) }
        if let v = t[hashPlaytime] { stats["playtime"] = Int(v) }
        return (player, stats)
    }

    /// 按地图点位编号换算出完成与发现状态。
    static func evaluate(_ t: [UInt32: UInt32], markers: [(id: String, type: String)]) -> (done: [String: Bool], found: [String: Bool]) {
        let clear = Murmur3.hash32("Clear")
        let open = Murmur3.hash32("Open")
        var done: [String: Bool] = [:]
        var found: [String: Bool] = [:]
        for m in markers {
            let visit = t[Murmur3.hash32("IsVisitLocation." + m.id)]
            switch m.type {
            case "shrine":
                guard let s = t[Murmur3.hash32("DungeonState." + m.id)] else { continue }
                if s == clear { done[m.id] = true }
                if s == clear || visit == 1 { found[m.id] = true }
            case "tower":
                if let a = t[Murmur3.hash32("IsActivateCannon." + m.id)], a == 1 { done[m.id] = true }
                if visit == 1 { found[m.id] = true }
            case "lightroot":
                if let s = t[Murmur3.hash32("ArrivalPointState." + m.id)], s == open { done[m.id] = true }
                if visit == 1 { found[m.id] = true }
            case "tear", "cave", "chasm", "well", "village", "stable", "temple":
                if visit == 1 { done[m.id] = true; found[m.id] = true }
            default:
                continue
            }
        }
        return (done, found)
    }

    private func loadMarkers() -> [(id: String, type: String)] {
        if let m = markers { return m }
        var out: [(id: String, type: String)] = []
        let url = Paths.web.appendingPathComponent("assets/markers.json")
        if let d = try? Data(contentsOf: url),
           let arr = (try? JSONSerialization.jsonObject(with: d)) as? [[String: Any]] {
            for p in arr {
                if let id = p["id"] as? String, let type = p["type"] as? String { out.append((id: id, type: type)) }
            }
        }
        markers = out
        return out
    }

    func info() -> [String: Any] {
        lock.lock()
        defer { lock.unlock() }
        guard let save = Config.shared.saveFile else {
            return ["available": false, "message": "尚未找到存档。可以在“随身神手通”里选择存档位置。", "done": [:], "found": [:]]
        }
        let mtime = ((try? FileManager.default.attributesOfItem(atPath: save.path))?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
        let key = "\(save.path)|\(mtime)"
        if key == cachedKey { return cached }
        var result: [String: Any] = ["available": false, "save": save.path, "modified": mtime, "done": [:], "found": [:]]
        guard let data = try? Data(contentsOf: save) else {
            result["message"] = "找到存档但读取失败，请检查文件权限。"
            return result
        }
        let bytes = [UInt8](data)
        guard let t = Progress.table(bytes) else {
            result["message"] = "这个存档的格式不是 progress.sav，暂时无法自动读取完成状态。"
            cachedKey = key; cached = result
            return result
        }
        let list = loadMarkers()
        let (done, found) = Progress.evaluate(t, markers: list)
        func count(_ type: String) -> (Int, Int) {
            let all = list.filter { $0.type == type }
            return (all.filter { done[$0.id] == true }.count, all.count)
        }
        let s = count("shrine"), tw = count("tower"), lr = count("lightroot")
        let ps = Progress.player(bytes, t)
        result["player"] = ps.player
        result["stats"] = ps.stats
        result["available"] = true
        result["done"] = done
        result["found"] = found
        result["message"] = "已从存档读取：神庙 \(s.0)/\(s.1) · 鸟望台 \(tw.0)/\(tw.1) · 破魔之根 \(lr.0)/\(lr.1)。克洛格需要在详情里手动标记。"
        cachedKey = key
        cached = result
        return result
    }
}
