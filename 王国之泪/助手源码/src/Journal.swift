import Foundation

/// 地点笔记：手动完成标记、文字笔记、截图。每个地点一个 JSON 文件，存在本机。
final class Journal {
    static let shared = Journal()
    private let lock = NSLock()
    private var dir: URL { Paths.support.appendingPathComponent("journal", isDirectory: true) }

    private func url(_ id: String) -> URL { dir.appendingPathComponent(id + ".json") }

    func get(_ id: String) -> [String: Any] {
        lock.lock(); defer { lock.unlock() }
        var d = readJSON(url(id)) as? [String: Any] ?? [:]
        d["id"] = id
        if d["completed"] == nil { d["completed"] = false }
        if d["note"] == nil { d["note"] = "" }
        if d["images"] == nil { d["images"] = [String]() }
        return d
    }

    func summary() -> [String: Any] {
        lock.lock(); defer { lock.unlock() }
        var out: [String: Any] = [:]
        for f in (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? [] where f.pathExtension == "json" {
            guard let d = readJSON(f) as? [String: Any] else { continue }
            let note = (d["note"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let images = (d["images"] as? [String] ?? []).count
            out[f.deletingPathExtension().lastPathComponent] = ["completed": d["completed"] as? Bool ?? false, "notes": !note.isEmpty || images > 0]
        }
        return out
    }

    func update(_ id: String, _ a: [String: Any]) throws -> [String: Any] {
        var d = get(id)
        if let c = a["completed"] as? Bool { d["completed"] = c }
        if let n = a["note"] as? String {
            guard n.count <= 20000 else { throw UserError("笔记太长（上限 2 万字）") }
            d["note"] = n
        }
        if let imgs = a["images"] as? [String] {
            guard imgs.count <= 8 else { throw UserError("每个地点最多保存 8 张图片") }
            for s in imgs {
                guard s.hasPrefix("data:image/png;base64,") || s.hasPrefix("data:image/jpeg;base64,") || s.hasPrefix("data:image/webp;base64,") else {
                    throw UserError("只支持 PNG、JPEG、WebP 图片")
                }
                guard s.utf8.count <= 4_000_000 else { throw UserError("单张图片请小于 3 MB") }
            }
            d["images"] = imgs
        }
        d["updated"] = Date().timeIntervalSince1970
        lock.lock(); defer { lock.unlock() }
        try writeAtomic(jsonData(d), to: url(id))
        return d
    }

    /// 导出成一个独立 HTML 文件，便于分享或备份。
    func export(_ id: String) throws -> Data {
        let d = get(id)
        let note = d["note"] as? String ?? ""
        let images = d["images"] as? [String] ?? []
        guard !note.isEmpty || !images.isEmpty else { throw UserError("这个地点还没有笔记") }
        func esc(_ s: String) -> String {
            s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: ">", with: "&gt;")
        }
        var html = "<!doctype html><meta charset=utf-8><title>\(esc(id)) 笔记</title>"
        html += "<style>body{font:15px/1.8 -apple-system,'PingFang SC',sans-serif;max-width:760px;margin:40px auto;padding:0 18px;color:#1d2a26}img{max-width:100%;border-radius:8px;margin:12px 0}pre{white-space:pre-wrap;font:inherit}</style>"
        html += "<h1>\(esc(id))</h1><p>\(d["completed"] as? Bool == true ? "已完成" : "未完成")</p><pre>\(esc(note))</pre>"
        for s in images { html += "<img src=\"\(esc(s))\" alt=\"\">" }
        return Data(html.utf8)
    }
}
