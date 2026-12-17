import Foundation

/// 地图底图：浏览时按需从公开地图仓库取图并缓存到本机；也可以一次性下载全部，离线使用。
final class Offline {
    static let shared = Offline()
    static let source = "https://raw.githubusercontent.com/zeldadungeon/maps/develop/public/totk/tiles"
    static let layers = ["surface", "sky", "depths"]

    private let lock = NSLock()
    private var unavailable = Set<String>()
    private var job: [String: Any] = ["running": false]
    private var cancelled = false
    private var countCache: (zoom: Int, time: Date, value: [String: Any])?
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 10
        c.httpMaximumConnectionsPerHost = 6
        c.waitsForConnectivity = false
        return URLSession(configuration: c)
    }()

    var root: URL { Config.shared.resourcesDirectory }
    var mode: String { Config.shared.get("offline_mode") as? String == "full" ? "full" : "lite" }
    private var maxZoom: Int { mode == "full" ? 6 : 5 }

    private func path(_ layer: String, _ z: Int, _ x: Int, _ y: Int) -> URL {
        root.appendingPathComponent("tiles/\(layer)/\(z)/\(x)_\(y).jpg")
    }

    private func fetch(_ layer: String, _ z: Int, _ x: Int, _ y: Int) -> Data? {
        let key = "\(layer)/\(z)/\(x)_\(y)"
        lock.lock(); let skip = unavailable.contains(key); lock.unlock()
        if skip { return nil }
        guard let url = URL(string: "\(Offline.source)/\(layer)/\(z)/\(x)_\(y).jpg") else { return nil }
        let sem = DispatchSemaphore(value: 0)
        var result: Data?
        session.dataTask(with: url) { d, r, _ in
            let code = (r as? HTTPURLResponse)?.statusCode ?? 0
            if code == 200, let d, d.count > 100, d.starts(with: [0xFF, 0xD8]) { result = d }
            else if code == 404 { self.lock.lock(); self.unavailable.insert(key); self.lock.unlock() }
            sem.signal()
        }.resume()
        _ = sem.wait(timeout: .now() + 12)
        if let result { try? writeAtomic(result, to: path(layer, z, x, y)) }
        return result
    }

    /// 地图请求的入口：先读缓存，没有再取。
    func tile(_ layer: String, _ z: Int, _ x: Int, _ y: Int) -> Data? {
        if let d = try? Data(contentsOf: path(layer, z, x, y)) { return d }
        return fetch(layer, z, x, y)
    }

    private func counts() -> [String: Any] {
        let zoom = maxZoom
        lock.lock()
        if let c = countCache, c.zoom == zoom, Date().timeIntervalSince(c.time) < 4 { lock.unlock(); return c.value }
        let missing = unavailable.count
        lock.unlock()
        var layers: [String: Any] = [:]
        var have = 0, total = 0, bytes: Int64 = 0
        let fm = FileManager.default
        for layer in Offline.layers {
            var lh = 0, lt = 0
            for z in 0...zoom {
                lt += 1 << (2 * z)
                let dir = root.appendingPathComponent("tiles/\(layer)/\(z)")
                for f in (try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.fileSizeKey])) ?? [] where f.pathExtension == "jpg" {
                    lh += 1
                    bytes += Int64((try? f.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
                }
            }
            layers[layer] = ["have": lh, "total": lt]
            have += lh; total += lt
        }
        let v: [String: Any] = ["have": have, "total": total, "unavailable": missing, "layers": layers, "bytes": bytes]
        lock.lock(); countCache = (zoom, Date(), v); lock.unlock()
        return v
    }

    func coverage() -> [String: Any] {
        let t = counts()
        lock.lock(); let j = job; lock.unlock()
        let mb = Int(((t["bytes"] as? Int64) ?? 0) / 1_048_576)
        return ["mode": mode, "path": root.path, "size_mb": mb, "tiles": t, "guides": ["have": 0, "total": 0], "job": j]
    }

    func cancel() { lock.lock(); cancelled = true; lock.unlock() }

    func startTileDownload() throws {
        lock.lock()
        if job["running"] as? Bool == true { lock.unlock(); throw UserError("已有下载在进行") }
        cancelled = false
        job = ["running": true, "kind": "tiles", "message": "正在准备下载…"]
        lock.unlock()
        let zmax = maxZoom
        DispatchQueue.global(qos: .utility).async {
            var todo: [(String, Int, Int, Int)] = []
            for layer in Offline.layers {
                for z in 0...zmax {
                    for x in 0..<(1 << z) { for y in 0..<(1 << z) where !FileManager.default.fileExists(atPath: self.path(layer, z, x, y).path) {
                        todo.append((layer, z, x, y))
                    } }
                }
            }
            let total = todo.count
            var done = 0, failed = 0
            let group = DispatchGroup(), gate = DispatchSemaphore(value: 6), progress = NSLock()
            for t in todo {
                self.lock.lock(); let stop = self.cancelled; self.lock.unlock()
                if stop { break }
                gate.wait(); group.enter()
                DispatchQueue.global(qos: .utility).async {
                    let ok = self.fetch(t.0, t.1, t.2, t.3) != nil
                    progress.lock(); done += 1; if !ok { failed += 1 }
                    let msg = "正在下载离线地图 \(done) / \(total)" + (failed > 0 ? "（\(failed) 张暂不可用）" : "")
                    progress.unlock()
                    self.lock.lock(); self.job["message"] = msg; self.countCache = nil; self.lock.unlock()
                    gate.signal(); group.leave()
                }
            }
            group.wait()
            self.lock.lock()
            let stopped = self.cancelled
            self.job = ["running": false, "kind": "tiles",
                        "message": stopped ? "已暂停，下次可以继续。" : (total == 0 ? "离线地图已完整保存。" : "下载完成" + (failed > 0 ? "，\(failed) 张源站暂无。" : "。"))]
            self.countCache = nil
            self.lock.unlock()
        }
    }
}
