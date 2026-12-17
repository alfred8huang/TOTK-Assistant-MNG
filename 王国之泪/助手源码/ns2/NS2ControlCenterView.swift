import AppKit
import SwiftUI
import WebKit

// 王国之泪 NS2 · macOS 26 / iPadOS 26 Liquid Glass 控制中心
// 5 大独立一级页签：地图 / 金手指 / 许愿台（纯原生）/ 蓝图库 / 画质

enum NS2ControlTab: String, CaseIterable, Identifiable {
    case map
    case cheats
    case wish
    case blueprints
    case graphics

    /// 启动器精简一级页签（移除离线无意义的许愿台，聚焦启动前高频配置与蓝图）
    static let launcherTabs: [NS2ControlTab] = [.graphics, .cheats, .map, .blueprints]

    var id: String { rawValue }

    var title: String {
        switch self {
        case .map: return "地图"
        case .cheats: return "金手指"
        case .wish: return "许愿台"
        case .blueprints: return "蓝图库"
        case .graphics: return "画质与渲染"
        }
    }

    var compactTitle: String {
        switch self {
        case .map: return "地图"
        case .cheats: return "金手指"
        case .wish: return "许愿"
        case .blueprints: return "蓝图"
        case .graphics: return "画质"
        }
    }

    var symbol: String {
        switch self {
        case .map: return "map"
        case .cheats: return "wand.and.stars"
        case .wish: return "sparkles"
        case .blueprints: return "cube.transparent"
        case .graphics: return "sparkles.tv"
        }
    }
}

enum NS2CheatCategory: String, CaseIterable, Identifiable {
    case combat = "战斗"
    case movement = "移动"
    case durability = "耐久与装备"
    case resources = "资源与料理"
    case world = "环境与其它"

    var id: String { rawValue }
}

struct NS2CheatItem: Identifiable, Equatable {
    let id: Int
    let name: String
    let available: Bool
    let enabled: Bool
    let problem: String
    let category: NS2CheatCategory

    var displayName: String {
        var cleaned = name.trimmingCharacters(in: .whitespacesAndNewlines)
        for prefix in ["NS2: ", "NS2:", "NS2：", "NS2 - "] {
            if cleaned.hasPrefix(prefix) {
                cleaned = String(cleaned.dropFirst(prefix.count)).trimmingCharacters(in: .whitespaces)
            }
        }
        return cleaned
    }

    static func categorize(_ name: String) -> NS2CheatCategory {
        if name.contains("伤害") || name.contains("弓") || name.contains("射箭") || name.contains("伙伴") {
            return .combat
        }
        if name.contains("精力") || name.contains("体力") || name.contains("马匹") || name.contains("潜行") || name.contains("跳跃") || name.contains("俯冲") {
            return .movement
        }
        if name.contains("耐久") || name.contains("箭矢") || name.contains("购物") {
            return .durability
        }
        if name.contains("生命") || name.contains("电池") || name.contains("料理") || name.contains("左纳乌") {
            return .resources
        }
        return .world
    }
}

enum NS2WishCategory: String, CaseIterable, Identifiable {
    case all = ""
    case food = "food"
    case meal = "meal"
    case material = "material"
    case weapon = "weapon"
    case bow = "bow"
    case shield = "shield"
    case armor = "armor"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .all: return "全部"
        case .food: return "食材"
        case .meal: return "料理"
        case .material: return "素材"
        case .weapon: return "武器"
        case .bow: return "弓"
        case .shield: return "盾牌"
        case .armor: return "防具"
        }
    }
}

struct NS2WishCatalogEntry: Identifiable, Equatable {
    let id: Int
    let actor: String
    let name: String
    let category: String
    let spawnable: Bool
    let reason: String
    let delivery: String

    var categoryTitle: String {
        NS2WishCategory(rawValue: category)?.title ?? "物品"
    }
}

struct NS2WeatherOption: Identifiable {
    let id: Int
    let title: String
    let symbol: String

    static let all: [NS2WeatherOption] = [
        NS2WeatherOption(id: 0, title: "晴天", symbol: "sun.max.fill"),
        NS2WeatherOption(id: 1, title: "阴天", symbol: "cloud.fill"),
        NS2WeatherOption(id: 2, title: "小雨", symbol: "cloud.drizzle.fill"),
        NS2WeatherOption(id: 3, title: "大雨", symbol: "cloud.rain.fill"),
        NS2WeatherOption(id: 7, title: "雷雨", symbol: "cloud.bolt.rain.fill"),
        NS2WeatherOption(id: 4, title: "下雪", symbol: "cloud.snow.fill"),
        NS2WeatherOption(id: 5, title: "暴雪", symbol: "wind.snow"),
        NS2WeatherOption(id: 99, title: "自然", symbol: "leaf.fill")
    ]
}

// MARK: - 本地嵌入式 WebView（支持双向 JS 桥接，用于地图、路书与蓝图库）
private final class NS2WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(target: WKScriptMessageHandler) {
        self.target = target
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}

struct NS2InlineWebView: NSViewRepresentable {
    let path: String
    let queryItems: [URLQueryItem]
    var onBridgeMessage: (([String: Any]) -> Void)? = nil
    var onWebViewReady: ((WKWebView) -> Void)? = nil

    private func buildLocalURL() -> URL? {
        var c = URLComponents()
        c.scheme = "http"
        c.host = "127.0.0.1"
        c.port = 8773
        c.path = path
        if !queryItems.isEmpty {
            c.queryItems = queryItems
        }
        return c.url
    }

    func makeNSView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        if onBridgeMessage != nil {
            cfg.userContentController.add(NS2WeakScriptHandler(target: context.coordinator), name: "ns2Overlay")
        }
        let wv = WKWebView(frame: .zero, configuration: cfg)
        wv.setValue(false, forKey: "drawsBackground")
        context.coordinator.onBridgeMessage = onBridgeMessage
        if let url = buildLocalURL() {
            context.coordinator.loadedKey = url.absoluteString
            wv.load(URLRequest(url: url))
        }
        onWebViewReady?(wv)
        return wv
    }

    func updateNSView(_ wv: WKWebView, context: Context) {
        context.coordinator.onBridgeMessage = onBridgeMessage
        guard let url = buildLocalURL() else { return }
        let key = url.absoluteString
        if context.coordinator.loadedKey != key {
            context.coordinator.loadedKey = key
            wv.load(URLRequest(url: url))
        }
    }

    static func dismantleNSView(_ nsView: WKWebView, coordinator: Coordinator) {
        nsView.configuration.userContentController.removeScriptMessageHandler(forName: "ns2Overlay")
    }

    func makeCoordinator() -> Coordinator { Coordinator() }
    final class Coordinator: NSObject, WKScriptMessageHandler {
        var loadedKey: String = ""
        var onBridgeMessage: (([String: Any]) -> Void)?

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            if let dict = message.body as? [String: Any] {
                DispatchQueue.main.async { [weak self] in
                    self?.onBridgeMessage?(dict)
                }
            }
        }
    }
}

// MARK: - 共享状态模型（直接调用同进程 HostControls / NS2Console / QR，无 @State）
final class NS2ControlModel: ObservableObject {
    @Published var activeTab: NS2ControlTab = .map
    @Published var showConnectPanel = false
    @Published var showRestartSettings = false
    @Published var showAdvancedGraphics = false
    @Published var advGraphics = NS2AdvancedGraphicsState()

    // 画质与设置
    @Published var resolution = "2048x1152"
    @Published var fps = "60"
    @Published var fpsLock = "auto"
    @Published var language = "zh-Hans"
    @Published var graphicsMode = "native"
    @Published var availableModes: [String] = ["native", "metalfx"]
    @Published var currentFps: Int? = nil
    @Published var mfxLockActive = false
    @Published var settingsBusy = false

    // 金手指
    @Published var cheats: [NS2CheatItem] = []
    @Published var cheatsOffline = true
    @Published var cheatSearch = ""
    @Published var cheatBatchBusy = false
    @Published var pendingCheatId: Int? = nil

    // 原生许愿台与属性/天气控制台
    @Published var wishItems: [NS2WishCatalogEntry] = []
    @Published var wishCatalogLoaded = false
    @Published var wishCatalogError: String? = nil
    @Published var wishSearch = ""
    @Published var wishCategory: NS2WishCategory = .all
    @Published var wishOnlySpawnable = true
    @Published var wishBusy = false
    @Published var wishCooldown = false
    @Published var wishPendingId: Int? = nil
    @Published var wishFeedback: String? = nil
    @Published var wishFeedbackKind = "" // "granted" | "unconfirmed" | "error" | ""

    @Published var consoleConnected = false
    @Published var capSpawn = false
    @Published var capScalars = false
    @Published var capWeather = false
    @Published var showConsoleStats = false
    @Published var consoleBusy = false

    @Published var statLife: Double = 12
    @Published var statMaxLife: Double = 12
    @Published var statStamina: Double = 1000
    @Published var statMaxStamina: Double = 1000
    @Published var statRupeesText = "0"
    @Published var statRupeesActual: Int? = nil
    @Published var lockLife = false
    @Published var lockMaxLife = false
    @Published var lockStamina = false
    @Published var lockRupees = false
    @Published var requestedWeather = 99
    @Published var weatherLocked = false

    // 局域网 / Tailscale 共享
    @Published var lanEnabled = false
    @Published var lanCode = ""
    @Published var lanUrls: [String] = []
    @Published var tailscaleUrls: [String] = []
    @Published var selectedQrUrl = ""
    @Published var qrImage: NSImage? = nil

    // 游戏状态与提示
    @Published var positionStatus = "offline"
    @Published var positionLayer = "surface"
    @Published var gameRunning = false
    @Published var gamePid: Int32? = nil
    @Published var starting = false
    @Published var notice: String? = nil

    var onGameStateChange: (() -> Void)?

    private var timer: Timer?
    private var noticeWork: DispatchWorkItem?
    private var qrCache: [String: NSImage] = [:]
    private let cheatQueue = DispatchQueue(label: "org.macnativegames.totk2.cheatbatch", qos: .userInitiated)
    private let consoleQueue = DispatchQueue(label: "org.macnativegames.totk2.console", qos: .userInitiated)
    private var catalogLoading = false
    private var sliderDragging = false

    var enabledCheatCount: Int {
        cheats.filter(\.enabled).count
    }

    var totalCheatCount: Int {
        max(cheats.count, 27)
    }

    var spawnableWishCount: Int {
        wishItems.filter(\.spawnable).count
    }

    var overlayStatusText: String {
        if enabledCheatCount > 0 {
            return "金手指 \(enabledCheatCount)"
        }
        if mfxLockActive {
            return "NS2 · MFX"
        }
        if let current = currentFps {
            return current == 0 ? "NS2 · ∞" : "NS2 · \(current)"
        }
        if fpsLock != "auto" && fpsLock != "0" {
            return "NS2 · \(fpsLock)"
        }
        return "NS2 · \(fps)"
    }

    init() {
        refresh()
    }

    deinit {
        timer?.invalidate()
    }

    func startPolling() {
        guard timer == nil else { return }
        refresh()
        timer = Timer.scheduledTimer(withTimeInterval: 1.8, repeats: true) { [weak self] _ in
            self?.refresh()
        }
    }

    func stopPolling() {
        timer?.invalidate()
        timer = nil
    }

    func setSliderDragging(_ dragging: Bool) {
        sliderDragging = dragging
    }

    func showNotice(_ text: String, duration: TimeInterval = 3.2) {
        noticeWork?.cancel()
        notice = text
        let work = DispatchWorkItem { [weak self] in
            self?.notice = nil
        }
        noticeWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + duration, execute: work)
    }

    func refresh() {
        let s = HostControls.settings()
        resolution = s["resolution"] ?? "2048x1152"
        fps = s["fps"] ?? "60"
        language = s["language"] ?? "zh-Hans"
        graphicsMode = s["mode"] ?? "native"
        availableModes = HostControls.modes
        advGraphics = NS2RuntimeGraphics.read()

        let f = HostControls.frame()
        fpsLock = s["fpslock"] ?? (f["configured"] as? String ?? "auto")
        currentFps = f["current"] as? Int
        mfxLockActive = f["mfx"] as? Bool ?? false

        let pos = HostControls.position()
        positionStatus = pos["status"] as? String ?? "offline"
        positionLayer = pos["layer"] as? String ?? "surface"
        let prevRunning = gameRunning
        let prevPid = gamePid
        gameRunning = pos["game_running"] as? Bool ?? false
        if let pidInt = pos["pid"] as? Int, pidInt > 0 {
            gamePid = Int32(pidInt)
        } else {
            gamePid = nil
        }
        if prevRunning != gameRunning || prevPid != gamePid {
            onGameStateChange?()
        }

        let liveRows = HostControls.snapshot()?["cheats"] as? [[String: Any]]
        cheatsOffline = (liveRows == nil)
        let enriched = HostControls.enrichCheats(liveRows ?? HostControls.offlineCheatRows())
        cheats = enriched.compactMap { row in
            guard let id = row["id"] as? Int, let name = row["name"] as? String else { return nil }
            let avail = row["available"] as? Bool ?? false
            let on = (row["enabled"] as? Bool == true) || (row["on"] as? Bool == true)
            let problem = row["problem"] as? String ?? ""
            return NS2CheatItem(
                id: id,
                name: name,
                available: avail,
                enabled: on,
                problem: problem,
                category: NS2CheatItem.categorize(name)
            )
        }

        refreshConsoleSnapshot()

        let shareResp = HostControls.share()
        if let dict = decodeJSON(shareResp.body) {
            lanEnabled = dict["enabled"] as? Bool ?? HostControls.allowed()
            lanCode = dict["code"] as? String ?? ""
            lanUrls = dict["urls"] as? [String] ?? []
            tailscaleUrls = dict["tailscale"] as? [String] ?? []
            syncSelectedQrUrl()
        }
    }

    // MARK: - 原生许愿台目录与控制台快照（直连 NS2Console）
    func loadWishCatalogIfNeeded() {
        guard !wishCatalogLoaded, !catalogLoading else { return }
        catalogLoading = true
        consoleQueue.async { [weak self] in
            guard let self else { return }
            let data = NS2Console.displayCatalog()
            var entries: [NS2WishCatalogEntry] = []
            var loadError: String? = nil

            if !data.isEmpty,
               let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
               let raw = root["items"] as? [[String: Any]] {
                for (idx, item) in raw.enumerated() {
                    guard let actor = item["actor"] as? String,
                          let name = item["name"] as? String else { continue }
                    entries.append(NS2WishCatalogEntry(
                        id: idx,
                        actor: actor,
                        name: name,
                        category: item["category"] as? String ?? "",
                        spawnable: item["spawnable"] as? Bool ?? false,
                        reason: item["spawn_reason"] as? String ?? "此物品尚不支持生成",
                        delivery: item["delivery"] as? String ?? "item"
                    ))
                }
            } else {
                do {
                    let fallback = try NS2Console.catalog()
                    entries = fallback.items.enumerated().map { idx, item in
                        NS2WishCatalogEntry(
                            id: idx,
                            actor: item.actor,
                            name: item.name,
                            category: "",
                            spawnable: item.spawnable,
                            reason: item.reason,
                            delivery: item.delivery
                        )
                    }
                } catch let e as UserError {
                    loadError = e.message
                } catch {
                    loadError = error.localizedDescription
                }
            }

            DispatchQueue.main.async {
                self.catalogLoading = false
                self.wishItems = entries
                self.wishCatalogError = loadError
                self.wishCatalogLoaded = !entries.isEmpty
            }
        }
    }

    private func refreshConsoleSnapshot() {
        guard let snap = NS2Console.snapshot(), positionStatus == "live" else {
            consoleConnected = false
            capSpawn = false
            capScalars = false
            capWeather = false
            return
        }
        consoleConnected = true
        let caps = snap["capabilities"] as? [String: Any] ?? [:]
        capSpawn = caps["spawn"] as? Bool ?? false
        capScalars = caps["scalars"] as? Bool ?? false
        capWeather = caps["weather"] as? Bool ?? false

        if !sliderDragging && !consoleBusy, let stats = snap["stats"] as? [String: Any] {
            if let v = (stats["max_life"] as? NSNumber)?.doubleValue, v >= 4 {
                statMaxLife = min(max(v, 4), 160)
            }
            if let v = (stats["life"] as? NSNumber)?.doubleValue, v >= 1 {
                statLife = min(max(v, 1), statMaxLife)
            }
            if let v = (stats["max_stamina"] as? NSNumber)?.doubleValue, v >= 1000 {
                statMaxStamina = min(max(v, 1000), 3000)
            }
            if let v = (stats["stamina"] as? NSNumber)?.doubleValue, v >= 0 {
                statStamina = min(max(v, 0), statMaxStamina)
            }
            if let r = (stats["rupees"] as? NSNumber)?.intValue {
                if statRupeesActual != r {
                    statRupeesActual = r
                    statRupeesText = String(r)
                }
            }
        }

        if let locks = snap["locks"] as? [NSNumber] {
            lockLife = locks.indices.contains(0) ? locks[0].boolValue : false
            lockMaxLife = locks.indices.contains(1) ? locks[1].boolValue : false
            lockStamina = locks.indices.contains(2) ? locks[2].boolValue : false
            lockRupees = locks.indices.contains(3) ? locks[3].boolValue : false
        }

        if let w = (snap["requested_weather"] as? NSNumber)?.intValue {
            requestedWeather = w
        }
        weatherLocked = snap["weather_locked"] as? Bool ?? false
    }

    func sendWish(_ entry: NS2WishCatalogEntry) {
        guard entry.spawnable, !wishBusy, !wishCooldown else { return }
        wishBusy = true
        wishCooldown = true
        wishPendingId = entry.id
        wishFeedback = "正在为「\(entry.name)」许愿…"
        wishFeedbackKind = ""

        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { [weak self] in
            self?.wishCooldown = false
        }

        consoleQueue.async { [weak self] in
            guard let self else { return }
            var msg = ""
            var kind = "error"
            do {
                let resp = try NS2Console.handleWish(["index": entry.id])
                if resp.status == 200, let dict = self.decodeJSON(resp.body) {
                    let status = dict["status"] as? String ?? ""
                    let delivery = dict["delivery"] as? String ?? entry.delivery
                    if status == "granted" {
                        kind = "granted"
                        msg = delivery == "chest"
                            ? "「\(entry.name)」的宝箱已出现，请打开宝箱领取"
                            : "「\(entry.name)」已出现在林克前方"
                    } else {
                        kind = "unconfirmed"
                        msg = "游戏已受理「\(entry.name)」，但暂未确认生成，请在游戏内查看"
                    }
                } else {
                    msg = self.errorMessage(from: resp.body) ?? "许愿失败 (\(resp.status))"
                }
            } catch let e as UserError {
                msg = e.message
            } catch {
                msg = error.localizedDescription
            }

            DispatchQueue.main.async {
                self.wishBusy = false
                self.wishPendingId = nil
                self.wishFeedback = msg
                self.wishFeedbackKind = kind
                self.refreshConsoleSnapshot()
            }
        }
    }

    func updateStat(field: String, value: Double) {
        guard consoleConnected, capScalars, !consoleBusy else { return }
        consoleBusy = true
        consoleQueue.async { [weak self] in
            guard let self else { return }
            var errText: String? = nil
            do {
                let resp = try NS2Console.handleStat(["field": field, "value": value])
                if resp.status != 200 {
                    errText = self.errorMessage(from: resp.body) ?? "属性写入失败"
                }
            } catch let e as UserError {
                errText = e.message
            } catch {
                errText = error.localizedDescription
            }
            DispatchQueue.main.async {
                self.consoleBusy = false
                self.refreshConsoleSnapshot()
                if let errText { self.showNotice(errText) }
            }
        }
    }

    func commitRupees() {
        let trimmed = statRupeesText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let val = Int(trimmed), (0...999999).contains(val) else {
            showNotice("卢比数值需为 0 ~ 999999 的整数")
            return
        }
        updateStat(field: "rupees", value: Double(val))
    }

    func toggleLock(field: String, current: Bool) {
        guard consoleConnected, capScalars, !consoleBusy else { return }
        consoleBusy = true
        consoleQueue.async { [weak self] in
            guard let self else { return }
            var errText: String? = nil
            do {
                let resp = try NS2Console.handleLock(["field": field, "on": !current])
                if resp.status != 200 {
                    errText = self.errorMessage(from: resp.body) ?? "锁定状态切换失败"
                }
            } catch let e as UserError {
                errText = e.message
            } catch {
                errText = error.localizedDescription
            }
            DispatchQueue.main.async {
                self.consoleBusy = false
                self.refreshConsoleSnapshot()
                if let errText { self.showNotice(errText) }
            }
        }
    }

    func setWeather(_ weatherId: Int, locked: Bool) {
        guard consoleConnected, capWeather, !consoleBusy else { return }
        let effectiveLock = weatherId == 99 ? false : locked
        consoleBusy = true
        consoleQueue.async { [weak self] in
            guard let self else { return }
            var errText: String? = nil
            do {
                let resp = try NS2Console.handleWeather(["weather": weatherId, "locked": effectiveLock])
                if resp.status != 200 {
                    errText = self.errorMessage(from: resp.body) ?? "天气切换失败"
                }
            } catch let e as UserError {
                errText = e.message
            } catch {
                errText = error.localizedDescription
            }
            DispatchQueue.main.async {
                self.consoleBusy = false
                self.refreshConsoleSnapshot()
                if let errText { self.showNotice(errText) }
            }
        }
    }

    // MARK: - 画质与设置操作
    func updateSetting(_ key: String, value: String) {
        settingsBusy = true
        defer { settingsBusy = false }
        do {
            let resp = try HostControls.preferencesResponse(false, [key: value])
            if resp.status == 200 {
                refresh()
                if gameRunning {
                    showNotice("已保存，重启游戏后生效")
                }
            } else {
                showNotice(errorMessage(from: resp.body) ?? "设置更新失败")
            }
        } catch {
            showNotice(error.localizedDescription)
        }
    }

    func updateGraphicsMode(_ mode: String) {
        settingsBusy = true
        defer { settingsBusy = false }
        do {
            let resp = try HostControls.preferencesResponse(true, ["mode": mode])
            if resp.status == 200 {
                refresh()
                if gameRunning {
                    showNotice("画质模式已保存，重启游戏后生效")
                }
            } else {
                showNotice(errorMessage(from: resp.body) ?? "画质模式更新失败")
            }
        } catch {
            showNotice(error.localizedDescription)
        }
    }

    func updateFpsLock(_ raw: String) {
        settingsBusy = true
        defer { settingsBusy = false }
        do {
            let resp = try HostControls.setFrame(raw)
            if resp.status == 200 {
                refresh()
            } else {
                let msg = errorMessage(from: resp.body) ?? "锁帧设置失败"
                showNotice(msg == "TOTK_MFX" ? "MetalFX 补帧接管中，暂不可手动锁帧" : msg)
            }
        } catch {
            showNotice(error.localizedDescription)
        }
    }

    var bestHighResMode: String? {
        for candidate in ["native5k", "mfx5k", "native4k"] where availableModes.contains(candidate) {
            return candidate
        }
        return nil
    }

    var preferredMetalFXMode: String {
        availableModes.contains("metalfx") ? "metalfx" : "native"
    }

    func applyPreset(_ preset: String) {
        settingsBusy = true
        defer { settingsBusy = false }
        do {
            var prefBody: [String: Any] = [:]
            var modeToSet = preferredMetalFXMode

            switch preset {
            case "eco":
                prefBody = ["resolution": "1280x720", "fps": "60"]
                if !mfxLockActive { prefBody["fpslock"] = "60" }
                modeToSet = preferredMetalFXMode
            case "balanced":
                prefBody = ["resolution": "2048x1152", "fps": "60"]
                if !mfxLockActive { prefBody["fpslock"] = "auto" }
                modeToSet = preferredMetalFXMode
            case "max":
                guard let high = bestHighResMode else { return }
                prefBody = ["fps": "60"]
                modeToSet = high
            default:
                return
            }

            let r1 = try HostControls.preferencesResponse(false, prefBody)
            if r1.status != 200 {
                showNotice(errorMessage(from: r1.body) ?? "预设应用失败")
                return
            }
            let r2 = try HostControls.preferencesResponse(true, ["mode": modeToSet])
            if r2.status != 200 {
                showNotice(errorMessage(from: r2.body) ?? "画质预设应用失败")
                return
            }
            refresh()
            showNotice(gameRunning ? "预设已保存，重启游戏后完整生效" : "已切换场景预设")
        } catch {
            showNotice(error.localizedDescription)
        }
    }

    func updateAdvancedGraphics(_ label: String, _ mutate: (inout NS2AdvancedGraphicsState) -> Void) {
        var next = advGraphics
        mutate(&next)
        advGraphics = next
        NS2RuntimeGraphics.write(next)
        showNotice("已同步「\(label)」到游戏配置目录")
    }

    func resetAdvancedEffects() {
        advGraphics = NS2RuntimeGraphics.resetEffects()
        showNotice("已恢复全部高级渲染与画面效果为游戏默认")
    }

    // MARK: - 金手指操作
    func toggleCheat(_ item: NS2CheatItem) {
        guard item.available, !cheatBatchBusy, pendingCheatId == nil else { return }
        let target = !item.enabled

        if cheatsOffline {
            do {
                let resp = try HostControls.cheat(["id": item.id, "enabled": target])
                if resp.status == 200 {
                    refresh()
                } else {
                    showNotice(errorMessage(from: resp.body) ?? "预设切换失败")
                }
            } catch {
                showNotice(error.localizedDescription)
            }
            return
        }

        pendingCheatId = item.id
        cheatQueue.async { [weak self] in
            guard let self else { return }
            if target {
                for (a, b) in HostControls.exclusiveCheatPairs {
                    let partnerId = item.id == a ? b : (item.id == b ? a : -1)
                    if partnerId >= 0, let partner = self.cheats.first(where: { $0.id == partnerId }), partner.enabled {
                        _ = self.sendOnlineCheatAndWait(id: partnerId, enabled: false)
                    }
                }
            }
            let err = self.sendOnlineCheatAndWait(id: item.id, enabled: target)
            DispatchQueue.main.async {
                self.pendingCheatId = nil
                self.refresh()
                if let err { self.showNotice(err) }
            }
        }
    }

    func disableAllCheats() {
        let activeItems = cheats.filter { $0.enabled && $0.available }
        guard !activeItems.isEmpty, !cheatBatchBusy else { return }

        if cheatsOffline {
            for item in activeItems {
                _ = try? HostControls.cheat(["id": item.id, "enabled": false])
            }
            refresh()
            showNotice("已关闭全部金手指预设")
            return
        }

        cheatBatchBusy = true
        cheatQueue.async { [weak self] in
            guard let self else { return }
            var firstError: String?
            for item in activeItems {
                if let err = self.sendOnlineCheatAndWait(id: item.id, enabled: false), firstError == nil {
                    firstError = err
                }
            }
            DispatchQueue.main.async {
                self.cheatBatchBusy = false
                self.refresh()
                self.showNotice(firstError ?? "已关闭全部实时金手指")
            }
        }
    }

    private func sendOnlineCheatAndWait(id: Int, enabled: Bool) -> String? {
        do {
            let resp = try HostControls.cheat(["id": id, "enabled": enabled])
            if resp.status != 200 {
                return errorMessage(from: resp.body) ?? "金手指指令失败 (\(resp.status))"
            }
            guard let dict = decodeJSON(resp.body), let token = dict["pending"] as? String else {
                return nil
            }
            let deadline = Date().addingTimeInterval(1.6)
            while Date() < deadline {
                if let ack = HostControls.snapshot()?["ack"] as? String, ack == token {
                    return nil
                }
                Thread.sleep(forTimeInterval: 0.06)
            }
            return nil
        } catch {
            return error.localizedDescription
        }
    }

    // MARK: - 局域网共享与二维码
    func setLanShare(_ enabled: Bool) {
        let resp = HostControls.share(enabled)
        if resp.status == 200 {
            refresh()
        } else {
            showNotice(errorMessage(from: resp.body) ?? "共享状态切换失败")
        }
    }

    func rotateLanCode() {
        let resp = HostControls.share(rotate: true)
        if resp.status == 200 {
            refresh()
            showNotice("已更换 8 位访问密码")
        }
    }

    func copyLanCode() {
        guard !lanCode.isEmpty else { return }
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(lanCode, forType: .string)
        showNotice("已复制访问密码")
    }

    func copyUrl(_ url: String) {
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(url, forType: .string)
        selectedQrUrl = url
        updateQrImage(for: url)
        showNotice("已复制连接地址")
    }

    func selectQrUrl(_ url: String) {
        selectedQrUrl = url
        updateQrImage(for: url)
    }

    private func syncSelectedQrUrl() {
        guard lanEnabled, !lanUrls.isEmpty else {
            selectedQrUrl = ""
            qrImage = nil
            return
        }
        if !lanUrls.contains(selectedQrUrl) {
            selectedQrUrl = tailscaleUrls.first ?? lanUrls.first ?? ""
        }
        updateQrImage(for: selectedQrUrl)
    }

    private func updateQrImage(for url: String) {
        guard !url.isEmpty else { qrImage = nil; return }
        if let cached = qrCache[url] {
            qrImage = cached
            return
        }
        if let data = QR.png(url), let img = NSImage(data: data) {
            qrCache[url] = img
            qrImage = img
        } else {
            qrImage = nil
        }
    }

    private func decodeJSON(_ data: Data) -> [String: Any]? {
        (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }

    private func errorMessage(from data: Data) -> String? {
        decodeJSON(data)?["error"] as? String
    }
}

// MARK: - 王国之泪配色系统（克制高光 + 通透轻玻璃）
enum TOTKPalette {
    static let darkInk = Color(red: 0.08, green: 0.11, blue: 0.13)
    static let warmGold = Color(red: 0.945, green: 0.824, blue: 0.502)
    static let zonaiCyan = Color(red: 0.392, green: 0.957, blue: 0.831)
    static let purahBlue = Color(red: 0.251, green: 0.690, blue: 0.957)
    static let coralWarn = Color(red: 0.98, green: 0.56, blue: 0.48)
    static let textPrimary = Color(red: 0.96, green: 0.96, blue: 0.93)
    static let textMuted = Color(red: 0.78, green: 0.83, blue: 0.85)
    static let placeholder = Color.white.opacity(0.62)
    static let subtleBorder = Color.white.opacity(0.16)
}

// MARK: - Apple Liquid Glass 材质封装（macOS 26+ / iOS 26+ 与 ultraThinMaterial 回退）
extension View {
    @ViewBuilder
    func totkDrawerGlass<S: InsettableShape>(_ shape: S, tint: Color) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            self
                .glassEffect(.regular.tint(tint), in: shape)
                .overlay(
                    shape.strokeBorder(
                        LinearGradient(
                            colors: [Color.white.opacity(0.36), Color.white.opacity(0.06), Color.white.opacity(0.18)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 0.9
                    )
                )
        } else {
            self.totkFallbackDrawer(shape, tint: tint)
        }
        #else
        self.totkFallbackDrawer(shape, tint: tint)
        #endif
    }

    @ViewBuilder
    func totkGlassControl<S: InsettableShape>(_ shape: S, tint: Color? = nil, interactive: Bool = true) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            if let tint {
                if interactive {
                    self.glassEffect(.regular.tint(tint).interactive(), in: shape)
                } else {
                    self.glassEffect(.regular.tint(tint), in: shape)
                }
            } else if interactive {
                self.glassEffect(.regular.interactive(), in: shape)
            } else {
                self.glassEffect(.regular, in: shape)
            }
        } else {
            self
                .background(.ultraThinMaterial, in: shape)
                .background(shape.fill(tint ?? Color.white.opacity(0.08)))
                .overlay(
                    shape.strokeBorder(
                        LinearGradient(
                            colors: [Color.white.opacity(0.30), Color.white.opacity(0.08)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 0.85
                    )
                )
        }
        #else
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill(tint ?? Color.white.opacity(0.08)))
            .overlay(
                shape.strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.30), Color.white.opacity(0.08)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 0.85
                )
            )
        #endif
    }

    @ViewBuilder
    func totkGlassGroup(spacing: CGFloat = 10) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) { self }
        } else {
            self
        }
        #else
        self
        #endif
    }

    func totkFallbackDrawer<S: InsettableShape>(_ shape: S, tint: Color) -> some View {
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill(tint))
            .overlay(
                shape.strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.30), Color.white.opacity(0.08), Color.white.opacity(0.18)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.0
                )
            )
    }

    func totkLightGlassCard(cornerRadius: CGFloat = 16) -> some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
        return self
            .background(
                shape.fill(
                    LinearGradient(
                        colors: [Color.white.opacity(0.09), Color.white.opacity(0.04)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            )
            .overlay(
                shape.strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.22), Color.white.opacity(0.06)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 0.8
                )
            )
    }
}

// MARK: - 通透轻玻璃卡片激活态（克制的左纳乌青/暖金微光）
struct TOTKActiveGlowModifier: ViewModifier {
    let active: Bool
    let cornerRadius: CGFloat

    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
        content
            .background(
                shape.fill(
                    active
                        ? LinearGradient(
                            colors: [
                                TOTKPalette.zonaiCyan.opacity(0.20),
                                TOTKPalette.warmGold.opacity(0.11)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                        : LinearGradient(
                            colors: [Color.white.opacity(0.08), Color.white.opacity(0.035)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                )
            )
            .overlay(
                shape.strokeBorder(
                    active
                        ? LinearGradient(
                            colors: [TOTKPalette.zonaiCyan.opacity(0.72), TOTKPalette.warmGold.opacity(0.62)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                        : LinearGradient(
                            colors: [Color.white.opacity(0.20), Color.white.opacity(0.06)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                    lineWidth: active ? 1.1 : 0.75
                )
            )
            .shadow(color: active ? TOTKPalette.zonaiCyan.opacity(0.14) : .clear, radius: 8)
    }
}

// MARK: - 主控制中心视图（5 大独立一级页签）
struct NS2ControlCenterView: View {
    @ObservedObject var model: NS2ControlModel
    var isDrawer: Bool = false
    var isWideDrawer: Bool = false
    var onToggleWide: (() -> Void)? = nil
    var onBack: (() -> Void)? = nil
    var onLaunch: () -> Void
    var onOpenWeb: (String) -> Void

    private var isCompactDrawer: Bool { isDrawer && !isWideDrawer }

    private static let languageOptions: [(String, String)] = [
        ("zh-Hans", "简体中文"), ("zh-Hant", "繁體中文"), ("en-US", "English"), ("ja", "日本語"),
        ("ko", "한국어"), ("fr", "Français"), ("de", "Deutsch"), ("es", "Español"),
        ("it", "Italiano"), ("nl", "Nederlands"), ("ru", "Русский"), ("pt-BR", "Português")
    ]

    var body: some View {
        let panelShape = RoundedRectangle(cornerRadius: isDrawer ? 28 : 24, style: .continuous)

        VStack(spacing: 0) {
            topNavBar

            if let notice = model.notice {
                HStack(spacing: 6) {
                    Circle()
                        .fill(TOTKPalette.purahBlue)
                        .frame(width: 6, height: 6)
                    Text(notice)
                        .font(.system(size: 12, weight: .medium))
                        .foregroundColor(TOTKPalette.textPrimary)
                        .lineLimit(2)
                    Spacer()
                }
                .padding(.horizontal, isDrawer ? 14 : 20)
                .padding(.vertical, 6)
                .background(TOTKPalette.purahBlue.opacity(0.14))
            }

            if model.showConnectPanel {
                ScrollView(.vertical, showsIndicators: true) {
                    connectPanel
                        .padding(isDrawer ? 14 : 22)
                        .frame(maxWidth: isDrawer ? .infinity : 920, alignment: .leading)
                        .frame(maxWidth: .infinity)
                }
            } else {
                switch model.activeTab {
                case .map:
                    mapTab
                case .cheats:
                    cheatsTab
                case .wish:
                    NS2WishConsoleView(model: model, isDrawer: isDrawer, isWideDrawer: isWideDrawer)
                case .blueprints:
                    blueprintsTab
                case .graphics:
                    ScrollView(.vertical, showsIndicators: true) {
                        graphicsTab
                            .padding(isDrawer ? 14 : 22)
                            .frame(maxWidth: isDrawer ? .infinity : 960, alignment: .leading)
                            .frame(maxWidth: .infinity)
                    }
                }
            }
        }
        .totkDrawerGlass(
            panelShape,
            tint: Color(red: 0.03, green: 0.06, blue: 0.09).opacity(isDrawer ? 0.16 : 0.42)
        )
        .clipShape(panelShape)
        .onAppear {
            model.startPolling()
            model.showRestartSettings = (!isDrawer && !model.gameRunning)
            if model.activeTab == .wish {
                model.loadWishCatalogIfNeeded()
            }
        }
    }

    // MARK: - 顶部悬浮液态玻璃导航栏（GlassEffectContainer + 5 独立一级页签）
    private var topNavBar: some View {
        HStack(spacing: isCompactDrawer ? 6 : 10) {
            if let onBack {
                Button(action: onBack) {
                    if isCompactDrawer {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(TOTKPalette.textPrimary)
                            .frame(width: 30, height: 30)
                            .contentShape(Circle())
                    } else {
                        HStack(spacing: 4) {
                            Image(systemName: isDrawer ? "chevron.right" : "chevron.left")
                                .font(.system(size: 11, weight: .semibold))
                            Text(isDrawer ? "收起" : "首页")
                                .font(.system(size: 12.5, weight: .semibold))
                                .lineLimit(1)
                        }
                        .foregroundColor(TOTKPalette.textPrimary)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .contentShape(Capsule())
                    }
                }
                .buttonStyle(.plain)
                .totkGlassControl(Capsule())
                .help(isDrawer ? "收起抽屉" : "返回首页")
            }

            if !isCompactDrawer {
                Spacer(minLength: 4)
            }

            HStack(spacing: isCompactDrawer ? 1 : 2) {
                ForEach(NS2ControlTab.launcherTabs) { tab in
                    let selected = !model.showConnectPanel && model.activeTab == tab
                    Button {
                        withAnimation(.spring(response: 0.28, dampingFraction: 0.84)) {
                            model.showConnectPanel = false
                            model.activeTab = tab
                        }
                        if tab == .wish {
                            model.loadWishCatalogIfNeeded()
                        }
                    } label: {
                        if isCompactDrawer {
                            VStack(spacing: 2) {
                                Image(systemName: tab.symbol)
                                    .font(.system(size: 11.5, weight: .semibold))
                                Text(tab.compactTitle)
                                    .font(.system(size: 9.5, weight: selected ? .bold : .medium))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.85)
                            }
                            .foregroundColor(selected ? Color.white : TOTKPalette.textPrimary.opacity(0.74))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 4.5)
                            .padding(.horizontal, 2)
                            .background(
                                Capsule().fill(selected ? Color.white.opacity(0.22) : Color.clear)
                            )
                            .contentShape(Capsule())
                        } else {
                            HStack(spacing: 5) {
                                Image(systemName: tab.symbol)
                                    .font(.system(size: 12, weight: .semibold))
                                Text(tab.title)
                                    .font(.system(size: 13, weight: .semibold))
                                    .lineLimit(1)
                            }
                            .foregroundColor(selected ? Color.white : TOTKPalette.textPrimary.opacity(0.76))
                            .padding(.horizontal, 14)
                            .padding(.vertical, 7)
                            .background(
                                Capsule().fill(selected ? Color.white.opacity(0.22) : Color.clear)
                            )
                            .contentShape(Capsule())
                        }
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(3)
            .frame(maxWidth: isCompactDrawer ? .infinity : nil)
            .totkGlassControl(Capsule(), tint: Color.white.opacity(0.05), interactive: true)

            if !isCompactDrawer {
                Spacer(minLength: 4)
            }

            HStack(spacing: isCompactDrawer ? 5 : 7) {
                if isDrawer, let onToggleWide {
                    Button(action: onToggleWide) {
                        Image(systemName: isWideDrawer ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right")
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(TOTKPalette.textPrimary)
                            .frame(width: 30, height: 30)
                            .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .totkGlassControl(Circle())
                    .help(isWideDrawer ? "收窄回侧边抽屉" : "展开 78% 宽屏")
                }

                Button {
                    withAnimation(.spring(response: 0.26, dampingFraction: 0.84)) {
                        model.showConnectPanel.toggle()
                    }
                } label: {
                    Image(systemName: model.lanEnabled ? "qrcode.viewfinder" : "antenna.radiowaves.left.and.right")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(model.showConnectPanel ? Color.white : (model.lanEnabled ? TOTKPalette.zonaiCyan : TOTKPalette.textPrimary.opacity(0.86)))
                        .frame(width: 30, height: 30)
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .totkGlassControl(
                    Circle(),
                    tint: model.showConnectPanel
                        ? TOTKPalette.zonaiCyan.opacity(0.32)
                        : (model.lanEnabled ? TOTKPalette.zonaiCyan.opacity(0.18) : nil)
                )
                .help("局域网扫码与扩展工具")
            }
        }
        .totkGlassGroup(spacing: isCompactDrawer ? 6 : 10)
        .padding(.horizontal, isCompactDrawer ? 10 : 18)
        .padding(.top, isDrawer ? 11 : 14)
        .padding(.bottom, 8)
    }

    // MARK: - 页签 1：地图（纯交互地图与实时定位）
    private var mapTab: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Circle()
                    .fill(model.positionStatus == "live" ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue)
                    .frame(width: 7, height: 7)
                Text(model.positionStatus == "live" ? "实时定位中 · \(layerTitle(model.positionLayer))" : (model.gameRunning ? "游戏运行中 · 等待读档" : "离线地图与攻略模式"))
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                    .lineLimit(1)

                Spacer()

                if isDrawer, let onToggleWide {
                    Button(action: onToggleWide) {
                        HStack(spacing: 4) {
                            Image(systemName: isWideDrawer ? "sidebar.right" : "rectangle.expand.vertical")
                                .font(.system(size: 10.5, weight: .semibold))
                            Text(isWideDrawer ? "侧边" : "宽屏")
                                .font(.system(size: 11, weight: .semibold))
                        }
                        .foregroundColor(TOTKPalette.warmGold)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 4)
                        .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                    .totkGlassControl(Capsule(), tint: TOTKPalette.warmGold.opacity(0.12))
                }

                #if os(macOS)
                if isDrawer {
                    Button {
                        onOpenWeb("map")
                    } label: {
                        Image(systemName: "arrow.up.right.square")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(TOTKPalette.textMuted)
                    }
                    .buttonStyle(.plain)
                    .help("在助手主窗口独立打开")
                }
                #endif
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 6)

            NS2InlineWebView(path: "/", queryItems: [URLQueryItem(name: "embed", value: "1")])
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - 页签 2：金手指（纯 27 项实时/预设开关 + 紧凑锁帧条）
    private var cheatsTab: some View {
        VStack(spacing: 0) {
            if isDrawer {
                compactFpsLockStrip
                    .padding(.horizontal, 14)
                    .padding(.top, 2)
                    .padding(.bottom, 8)
            }

            ScrollView(.vertical, showsIndicators: true) {
                cheatsGridContent
                    .padding(isDrawer ? 14 : 22)
                    .frame(maxWidth: isDrawer ? .infinity : 980, alignment: .leading)
                    .frame(maxWidth: .infinity)
            }
        }
    }

    private var compactFpsLockStrip: some View {
        HStack(spacing: 5) {
            Text("锁帧")
                .font(.system(size: 11, weight: .bold))
                .foregroundColor(TOTKPalette.warmGold)

            ForEach([("auto", "自动"), ("0", "不限"), ("30", "30"), ("40", "40"), ("60", "60")], id: \.0) { val, title in
                let active = model.fpsLock == val
                Button {
                    model.updateFpsLock(val)
                } label: {
                    Text(title)
                        .font(.system(size: 11, weight: active ? .bold : .medium))
                        .foregroundColor(active ? TOTKPalette.darkInk : TOTKPalette.textPrimary)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(Capsule().fill(active ? TOTKPalette.zonaiCyan : Color.white.opacity(0.09)))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .disabled(model.settingsBusy || model.mfxLockActive)
            }
            Spacer(minLength: 0)
        }
        .opacity(model.mfxLockActive ? 0.55 : 1)
    }

    private var cheatsGridContent: some View {
        VStack(alignment: .leading, spacing: 14) {
            cheatsToolbar

            let filtered = filteredCheats
            if filtered.isEmpty {
                Text("没有匹配的金手指条目")
                    .font(.system(size: 13))
                    .foregroundColor(TOTKPalette.textMuted)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 28)
            } else {
                let cols = Array(repeating: GridItem(.flexible(), spacing: 10), count: isCompactDrawer ? 2 : 3)
                ForEach(NS2CheatCategory.allCases) { category in
                    let items = filtered.filter { $0.category == category }
                    if !items.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            HStack(spacing: 6) {
                                Text(category.rawValue)
                                    .font(.system(size: 12.5, weight: .bold))
                                    .foregroundColor(TOTKPalette.warmGold)
                                Text("\(items.filter(\.enabled).count)/\(items.count)")
                                    .font(.system(size: 11, weight: .semibold, design: .monospaced))
                                    .foregroundColor(TOTKPalette.textMuted)
                            }
                            LazyVGrid(columns: cols, spacing: 10) {
                                ForEach(items) { item in
                                    cheatCard(item)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private var cheatsToolbar: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundColor(TOTKPalette.placeholder)
                    ZStack(alignment: .leading) {
                        if model.cheatSearch.isEmpty {
                            Text("搜索金手指名称…")
                                .font(.system(size: 12.5))
                                .foregroundColor(TOTKPalette.placeholder)
                                .shadow(color: Color.black.opacity(0.45), radius: 1, x: 0, y: 1)
                                .allowsHitTesting(false)
                        }
                        TextField("", text: $model.cheatSearch)
                            .textFieldStyle(.plain)
                            .font(.system(size: 12.5))
                            .foregroundColor(TOTKPalette.textPrimary)
                    }
                    if !model.cheatSearch.isEmpty {
                        Button { model.cheatSearch = "" } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 12))
                                .foregroundColor(TOTKPalette.textMuted)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(Capsule().fill(Color.white.opacity(0.08)))
                .overlay(Capsule().strokeBorder(Color.white.opacity(0.16), lineWidth: 0.75))

                Button {
                    model.disableAllCheats()
                } label: {
                    Text(model.cheatBatchBusy ? "关闭中…" : "一键全关")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(model.enabledCheatCount > 0 ? TOTKPalette.warmGold : TOTKPalette.textMuted)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .contentShape(Capsule())
                }
                .totkGlassControl(Capsule())
                .buttonStyle(.plain)
                .disabled(model.enabledCheatCount == 0 || model.cheatBatchBusy)
            }

            HStack(spacing: 8) {
                Text("已开 \(model.enabledCheatCount) / \(model.totalCheatCount)")
                    .font(.system(size: 11.5, weight: .semibold, design: .monospaced))
                    .foregroundColor(model.enabledCheatCount > 0 ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(Color.white.opacity(0.09)))

                Text(model.cheatsOffline ? "启动前预设" : "实时同步")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(model.cheatsOffline ? TOTKPalette.purahBlue : TOTKPalette.zonaiCyan)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill((model.cheatsOffline ? TOTKPalette.purahBlue : TOTKPalette.zonaiCyan).opacity(0.14)))

                Spacer()
            }
        }
    }

    private func cheatCard(_ item: NS2CheatItem) -> some View {
        let isPending = model.pendingCheatId == item.id
        return Button {
            model.toggleCheat(item)
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .center, spacing: 8) {
                    Text(item.displayName)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(item.enabled ? Color.white : TOTKPalette.textPrimary.opacity(0.88))
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    Image(systemName: item.enabled ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(item.enabled ? TOTKPalette.zonaiCyan : Color.white.opacity(0.24))
                }

                if isPending || !item.available {
                    Text(isPending ? "同步中…" : item.problem)
                        .font(.system(size: 10.5, weight: .medium))
                        .foregroundColor(isPending ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                        .lineLimit(1)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!item.available || model.cheatBatchBusy || isPending)
        .opacity(item.available ? 1 : 0.45)
        .modifier(TOTKActiveGlowModifier(active: item.enabled, cornerRadius: 14))
    }

    private var filteredCheats: [NS2CheatItem] {
        let q = model.cheatSearch.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return model.cheats }
        return model.cheats.filter {
            $0.displayName.localizedCaseInsensitiveContains(q) || $0.name.localizedCaseInsensitiveContains(q)
        }
    }

    // MARK: - 页签 4：蓝图库（独立一级页签）
    private var blueprintsTab: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Image(systemName: "cube.transparent")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.zonaiCyan)
                Text("左纳乌构建中心 · 离线精选与无限蓝图库")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                    .lineLimit(1)

                Spacer()

                #if os(macOS)
                if isDrawer {
                    Button {
                        onOpenWeb("blueprints")
                    } label: {
                        HStack(spacing: 4) {
                            Text("独立窗口")
                                .font(.system(size: 11, weight: .semibold))
                            Image(systemName: "arrow.up.right.square")
                                .font(.system(size: 11, weight: .semibold))
                        }
                        .foregroundColor(TOTKPalette.warmGold)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 4)
                        .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                    .totkGlassControl(Capsule(), tint: TOTKPalette.warmGold.opacity(0.10))
                    .help("在助手主窗口独立打开蓝图库")
                }
                #endif
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 6)

            NS2InlineWebView(path: "/blueprints.html", queryItems: [URLQueryItem(name: "embed", value: "1")])
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    // MARK: - 页签 5：画质与性能（实时锁帧置顶 + 场景预设 + 启动前配置）
    private var graphicsTab: some View {
        VStack(alignment: .leading, spacing: 16) {
            sectionTitle(
                "实时锁帧",
                subtitle: model.mfxLockActive ? "MetalFX 补帧接管中，暂不可手动覆盖" : "无需重启游戏，实时生效"
            )
            optionGroup(
                label: nil,
                options: [("auto", "自动"), ("0", "不限"), ("30", "30 FPS"), ("40", "40 FPS"), ("60", "60 FPS")],
                selected: model.fpsLock,
                disabled: model.settingsBusy || model.mfxLockActive
            ) { model.updateFpsLock($0) }

            DisclosureGroup(isExpanded: $model.showRestartSettings) {
                VStack(alignment: .leading, spacing: 14) {
                    presetCardsRow

                    optionGroup(
                        label: "基础渲染分辨率",
                        options: [
                            ("1280x720", "1280×720"),
                            ("2048x1152", "2048×1152"),
                            ("2560x1440", "2560×1440")
                        ],
                        selected: model.resolution,
                        disabled: model.settingsBusy
                    ) { model.updateSetting("resolution", value: $0) }

                    optionGroup(
                        label: "目标帧率",
                        options: [("30", "30 Hz"), ("40", "40 Hz"), ("60", "60 Hz"), ("90", "90 Hz"), ("120", "120 Hz")],
                        selected: model.fps,
                        disabled: model.settingsBusy
                    ) { model.updateSetting("fps", value: $0) }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("画质模式（4K/5K 会覆盖上方基础分辨率）")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(TOTKPalette.textMuted)
                        graphicsModeGrid
                    }

                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("游戏语言")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(TOTKPalette.textPrimary)
                            Text("下次启动游戏生效")
                                .font(.system(size: 11))
                                .foregroundColor(TOTKPalette.textMuted)
                        }
                        Spacer()
                        Picker("", selection: Binding(
                            get: { model.language },
                            set: { model.updateSetting("language", value: $0) }
                        )) {
                            ForEach(Self.languageOptions, id: \.0) { code, label in
                                Text(label).tag(code)
                            }
                        }
                        .labelsHidden()
                        .frame(width: 150)
                        .disabled(model.settingsBusy)
                    }
                    .padding(12)
                    .totkLightGlassCard(cornerRadius: 14)
                }
                .padding(.top, 10)
            } label: {
                HStack(spacing: 8) {
                    Text("启动前画质与语言配置")
                        .font(.system(size: 13.5, weight: .bold))
                        .foregroundColor(TOTKPalette.warmGold)
                    if model.gameRunning {
                        Text("需重启游戏生效")
                            .font(.system(size: 10.5, weight: .semibold))
                            .foregroundColor(TOTKPalette.purahBlue)
                            .padding(.horizontal, 7)
                            .padding(.vertical, 2)
                            .background(Capsule().fill(TOTKPalette.purahBlue.opacity(0.14)))
                    }
                    Spacer()
                }
            }
            .accentColor(TOTKPalette.warmGold)

            // 高级渲染与画面效果（与游戏内设置面板同源持久化）
            DisclosureGroup(isExpanded: $model.showAdvancedGraphics) {
                advancedGraphicsSection
                    .padding(.top, 10)
            } label: {
                HStack(spacing: 8) {
                    Text("高级渲染与画面效果（与游戏内设置同步）")
                        .font(.system(size: 13.5, weight: .bold))
                        .foregroundColor(TOTKPalette.zonaiCyan)
                    Text("同源配置")
                        .font(.system(size: 10.5, weight: .semibold))
                        .foregroundColor(TOTKPalette.zonaiCyan)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 2)
                        .background(Capsule().fill(TOTKPalette.zonaiCyan.opacity(0.14)))
                    Spacer()
                }
            }
            .accentColor(TOTKPalette.zonaiCyan)

            if !isDrawer && !model.gameRunning {
                launchBar
            }
        }
    }

    private var advancedGraphicsSection: some View {
        let g = model.advGraphics
        return VStack(alignment: .leading, spacing: 16) {
            // 分组 1：基础分辨率与帧率
            VStack(alignment: .leading, spacing: 10) {
                sectionTitle("基础分辨率与帧率", subtitle: "写入游戏支持目录，与游戏内「显示」页双向同步")

                advancedToggleRow(
                    title: "自适应窗口分辨率",
                    subtitle: "画面比例与分辨率随窗口大小自动调整（关闭后恢复上方选择）",
                    isOn: g.windowRes
                ) { v in
                    model.updateAdvancedGraphics("自适应窗口分辨率") { $0.windowRes = v }
                }

                optionGroup(
                    label: "画面比例（graphics-aspect.txt）",
                    options: [("16:9", "16:9"), ("16:10", "16:10"), ("21:9", "21:9"), ("32:9", "32:9")],
                    selected: g.aspectRatio,
                    disabled: g.windowRes
                ) { v in
                    model.updateAdvancedGraphics("画面比例 \(v)") { $0.aspectRatio = v }
                }

                optionGroup(
                    label: "MetalFX 补帧（graphics-frame.txt）",
                    options: [("0", "关"), ("1", "30+30"), ("2", "40+40"), ("3", "50+50"), ("5", "60+60"), ("4", "不限帧")],
                    selected: String(g.frameInterp),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("MetalFX 补帧") { $0.frameInterp = n }
                    }
                }

                optionGroup(
                    label: "性能信息 HUD（graphics-overlay.txt）",
                    options: [("0", "关"), ("4", "极简 FPS"), ("2", "FPS + 时间"), ("1", "全部"), ("3", "调试信息")],
                    selected: String(g.overlayMode),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("性能信息 HUD") { $0.overlayMode = n }
                    }
                }

                LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: 10)], spacing: 10) {
                    advancedToggleRow(
                        title: "帧率图（fps-graph.txt）",
                        subtitle: "在 HUD 旁显示实时帧率折线图",
                        isOn: g.fpsGraph
                    ) { v in
                        model.updateAdvancedGraphics("帧率图") { $0.fpsGraph = v }
                    }
                    advancedToggleRow(
                        title: "GPU 保活（gpu-keepalive.txt）",
                        subtitle: "防止 GPU 帧间降频（关闭更省电降温）",
                        isOn: g.gpuKeepalive
                    ) { v in
                        model.updateAdvancedGraphics("GPU 保活") { $0.gpuKeepalive = v }
                    }
                }
            }
            .padding(14)
            .totkLightGlassCard(cornerRadius: 16)

            // 分组 2：抗锯齿与清晰度
            VStack(alignment: .leading, spacing: 10) {
                sectionTitle("抗锯齿与清晰度", subtitle: "边缘平滑、FXAA / SMAA、FSR 锐化、各向异性过滤与清晰度模组")

                optionGroup(
                    label: "边缘平滑 TAA（graphics-taa.txt）",
                    options: [("off", "关"), ("fast", "快速"), ("metalfx", "MetalFX")],
                    selected: g.edgeSmoothing,
                    disabled: false
                ) { v in
                    model.updateAdvancedGraphics("边缘平滑") { $0.edgeSmoothing = v }
                }

                optionGroup(
                    label: "抗锯齿方式（graphics-aa-method.txt）",
                    options: [("0", "关"), ("1", "FXAA"), ("2", "SMAA")],
                    selected: String(g.aaMethod),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("抗锯齿方式") { $0.aaMethod = n }
                    }
                }

                if g.aaMethod == 1 {
                    optionGroup(
                        label: "FXAA 质量（graphics-fxaa-quality.txt）",
                        options: [("0", "原版"), ("1", "Quality")],
                        selected: String(g.fxaaQuality),
                        disabled: false
                    ) { v in
                        if let n = Int(v) {
                            model.updateAdvancedGraphics("FXAA 质量") { $0.fxaaQuality = n }
                        }
                    }
                } else if g.aaMethod == 2 {
                    optionGroup(
                        label: "SMAA 质量（graphics-smaa-quality.txt）",
                        options: [("0", "Low"), ("1", "Medium"), ("2", "High"), ("3", "Ultra")],
                        selected: String(g.smaaQuality),
                        disabled: false
                    ) { v in
                        if let n = Int(v) {
                            model.updateAdvancedGraphics("SMAA 质量") { $0.smaaQuality = n }
                        }
                    }
                }

                optionGroup(
                    label: "FSR 锐化（graphics-sharpen.txt）",
                    options: [("0", "关"), ("25", "25%"), ("50", "50%"), ("75", "75%"), ("100", "100%")],
                    selected: String(g.sharpen),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("FSR 锐化") { $0.sharpen = n }
                    }
                }

                optionGroup(
                    label: "各向异性过滤（graphics-aniso.txt）",
                    options: [("0", "关（原样）"), ("2", "2×"), ("4", "4×"), ("8", "8×"), ("16", "16×")],
                    selected: String(g.aniso),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("各向异性过滤") { $0.aniso = n }
                    }
                }

                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("画面清晰度模组（Clarity）")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(TOTKPalette.textPrimary)
                        Text("由游戏内「画面清晰度」页生成并重建调色板，此处同步当前启用状态")
                            .font(.system(size: 11))
                            .foregroundColor(TOTKPalette.textMuted)
                    }
                    Spacer()
                    Text(g.claritySummary)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundColor(TOTKPalette.zonaiCyan)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(Capsule().fill(TOTKPalette.zonaiCyan.opacity(0.14)))
                }
                .padding(11)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white.opacity(0.05)))
            }
            .padding(14)
            .totkLightGlassCard(cornerRadius: 16)

            // 分组 3：画面效果
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    sectionTitle("画面效果", subtitle: "环境光遮蔽、视野、LOD、渲染距离、阴影与着色器开关")
                    Spacer()
                    Button {
                        model.resetAdvancedEffects()
                    } label: {
                        Text("恢复默认效果")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(TOTKPalette.warmGold)
                            .padding(.horizontal, 12)
                            .frame(minHeight: 36)
                            .totkGlassControl(Capsule(), tint: TOTKPalette.warmGold.opacity(0.12))
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }

                optionGroup(
                    label: "环境光遮蔽增强 SSAO（ssao.txt）",
                    options: [("0", "关（原样）"), ("150", "1.5×"), ("200", "2×"), ("300", "3×")],
                    selected: String(g.ssao),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("环境光遮蔽增强") { $0.ssao = n }
                    }
                }

                optionGroup(
                    label: "视野 FOV（graphics-fov.txt）",
                    options: [("80", "0.8×"), ("90", "0.9×"), ("100", "1× 原样"), ("110", "1.1×"), ("120", "1.2×"), ("130", "1.3×"), ("140", "1.4×"), ("150", "1.5×")],
                    selected: String(g.fov),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("视野 FOV") { $0.fov = n }
                    }
                }

                optionGroup(
                    label: "模型细节距离 LOD（graphics-lod.txt）",
                    options: [("100", "1× 原样"), ("200", "2×"), ("400", "4×"), ("1000", "10×"), ("2000", "20×"), ("5000", "50×"), ("10000", "100×"), ("max", "始终最高")],
                    selected: g.lod,
                    disabled: false
                ) { v in
                    model.updateAdvancedGraphics("模型细节距离") { $0.lod = v }
                }

                optionGroup(
                    label: "渲染距离（graphics-far.txt）",
                    options: [("100", "1× 原样"), ("200", "2×"), ("300", "3×"), ("500", "5×"), ("800", "8×"), ("1000", "10×")],
                    selected: String(g.farScale),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("渲染距离") { $0.farScale = n }
                    }
                }

                optionGroup(
                    label: "阴影分辨率（graphics-shadow.txt）",
                    options: [("0", "关（无阴影）"), ("100", "1× (800)"), ("200", "2× (1600)"), ("300", "3× (2400)"), ("400", "4× (3200)")],
                    selected: String(g.shadow),
                    disabled: false
                ) { v in
                    if let n = Int(v) {
                        model.updateAdvancedGraphics("阴影分辨率") { $0.shadow = n }
                    }
                }

                LazyVGrid(columns: [GridItem(.adaptive(minimum: 195), spacing: 10)], spacing: 10) {
                    advancedToggleRow(title: "景深（graphics-dof.txt）", subtitle: "远景与对话背景虚化", isOn: g.dof) { v in
                        model.updateAdvancedGraphics("景深") { $0.dof = v }
                    }
                    advancedToggleRow(title: "环境光遮蔽（ao）", subtitle: "关闭可略微提帧", isOn: g.fxAo) { v in
                        model.updateAdvancedGraphics("环境光遮蔽") { $0.fxAo = v }
                    }
                    advancedToggleRow(title: "草叶渲染（grass）", subtitle: "地表草叶着色器开关", isOn: g.fxGrass) { v in
                        model.updateAdvancedGraphics("草叶渲染") { $0.fxGrass = v }
                    }
                    advancedToggleRow(title: "体积雾（vfog）", subtitle: "光线散射体积雾", isOn: g.fxVfog) { v in
                        model.updateAdvancedGraphics("体积雾") { $0.fxVfog = v }
                    }
                    advancedToggleRow(title: "雾效（fog）", subtitle: "大气远景雾层", isOn: g.fxFog) { v in
                        model.updateAdvancedGraphics("雾效") { $0.fxFog = v }
                    }
                }
            }
            .padding(14)
            .totkLightGlassCard(cornerRadius: 16)
        }
    }

    private func advancedToggleRow(
        title: String,
        subtitle: String,
        isOn: Bool,
        onToggle: @escaping (Bool) -> Void
    ) -> some View {
        Button {
            onToggle(!isOn)
        } label: {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(isOn ? TOTKPalette.textPrimary : TOTKPalette.textMuted)
                        .lineLimit(1)
                    Text(subtitle)
                        .font(.system(size: 10.5))
                        .foregroundColor(TOTKPalette.textMuted)
                        .lineLimit(1)
                }
                Spacer(minLength: 6)
                Text(isOn ? "开" : "关")
                    .font(.system(size: 11.5, weight: .bold))
                    .foregroundColor(isOn ? TOTKPalette.darkInk : TOTKPalette.textMuted)
                    .frame(minWidth: 38, minHeight: 26)
                    .background(Capsule().fill(isOn ? TOTKPalette.zonaiCyan : Color.white.opacity(0.10)))
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 9)
            .frame(minHeight: 46)
            .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
        .modifier(TOTKActiveGlowModifier(active: isOn, cornerRadius: 12))
    }

    private var presetCardsRow: some View {
        let mfx = model.preferredMetalFXMode
        let ecoActive = model.resolution == "1280x720" && model.graphicsMode == mfx && model.fps == "60" && (model.fpsLock == "60" || model.mfxLockActive)
        let balActive = model.resolution == "2048x1152" && model.graphicsMode == mfx && model.fps == "60" && (model.fpsLock == "auto" || model.mfxLockActive)
        let maxMode = model.bestHighResMode
        let maxActive = maxMode != nil && model.graphicsMode == maxMode && model.fps == "60"

        let cols = [GridItem(.adaptive(minimum: isCompactDrawer ? 160 : 210), spacing: 10)]
        return LazyVGrid(columns: cols, spacing: 10) {
            presetCard(
                title: "低温省电 / iPad 甜点",
                detail: "720p · \(mfx.uppercased()) · 锁 60",
                active: ecoActive
            ) { model.applyPreset("eco") }

            presetCard(
                title: "NS2 原生均衡",
                detail: "1152p · \(mfx.uppercased()) · 自动锁帧",
                active: balActive
            ) { model.applyPreset("balanced") }

            if let high = maxMode {
                presetCard(
                    title: "桌面满血 4K/5K",
                    detail: "\(modeTitle(high)) · 60Hz",
                    active: maxActive
                ) { model.applyPreset("max") }
            }
        }
    }

    private func presetCard(title: String, detail: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text(title)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                    Spacer()
                    if active {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 13))
                            .foregroundColor(TOTKPalette.zonaiCyan)
                    }
                }
                Text(detail)
                    .font(.system(size: 11))
                    .foregroundColor(TOTKPalette.textMuted)
                    .lineLimit(1)
            }
            .padding(11)
            .frame(maxWidth: .infinity, minHeight: 54, alignment: .leading)
            .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(model.settingsBusy)
        .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 12))
    }

    private var graphicsModeGrid: some View {
        let cols = [GridItem(.adaptive(minimum: isCompactDrawer ? 140 : 180), spacing: 8)]
        return LazyVGrid(columns: cols, spacing: 8) {
            ForEach(model.availableModes, id: \.self) { mode in
                let active = model.graphicsMode == mode
                Button {
                    model.updateGraphicsMode(mode)
                } label: {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(modeTitle(mode))
                            .font(.system(size: 12.5, weight: .semibold))
                            .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                        Text(modeDesc(mode))
                            .font(.system(size: 10.5))
                            .foregroundColor(TOTKPalette.textMuted)
                            .lineLimit(1)
                    }
                    .padding(10)
                    .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                    .contentShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
                }
                .buttonStyle(.plain)
                .disabled(model.settingsBusy)
                .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 11))
            }
        }
    }

    private func optionGroup(
        label: String?,
        options: [(String, String)],
        selected: String,
        disabled: Bool,
        onSelect: @escaping (String) -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if let label {
                Text(label)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(TOTKPalette.textMuted)
            }
            let cols = [GridItem(.adaptive(minimum: isDrawer ? 82 : 100), spacing: 8)]
            LazyVGrid(columns: cols, spacing: 8) {
                ForEach(options, id: \.0) { value, title in
                    let active = selected == value
                    Button {
                        onSelect(value)
                    } label: {
                        Text(title)
                            .font(.system(size: 12.5, weight: active ? .semibold : .medium))
                            .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                            .lineLimit(1)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 10)
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .contentShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .disabled(disabled)
                    .opacity(disabled && !active ? 0.52 : 1)
                    .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 10))
                }
            }
        }
    }

    private var launchBar: some View {
        Button(action: onLaunch) {
            HStack(spacing: 8) {
                Image(systemName: "play.fill")
                    .font(.system(size: 13, weight: .bold))
                Text(model.starting ? "正在启动王国之泪 NS2…" : "启动游戏")
                    .font(.system(size: 14.5, weight: .bold))
                    .kerning(1.5)
            }
            .foregroundColor(TOTKPalette.darkInk)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(
                Capsule().fill(
                    LinearGradient(
                        colors: [TOTKPalette.zonaiCyan, TOTKPalette.warmGold],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
            )
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .disabled(model.starting)
        .padding(.top, 4)
    }

    // MARK: - 顶部按钮呼出的局域网共享与扩展工具面板
    private var connectPanel: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                sectionTitle("局域网 / Tailscale 共享", subtitle: "手机或 iPad 扫码查看实时地图与攻略")
                Spacer()
                Button("返回") {
                    withAnimation(.spring(response: 0.24, dampingFraction: 0.85)) {
                        model.showConnectPanel = false
                    }
                }
                .buttonStyle(.plain)
                .font(.system(size: 12, weight: .semibold))
                .foregroundColor(TOTKPalette.warmGold)
                .padding(.horizontal, 11)
                .padding(.vertical, 5)
                .totkGlassControl(Capsule())
            }

            Button {
                model.setLanShare(!model.lanEnabled)
            } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(model.lanEnabled ? "局域网共享已开启" : "局域网共享已关闭")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(model.lanEnabled ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                        Text(model.lanEnabled ? "仅允许持有 8 位访问密码的同网段设备连接" : "开启后生成只读访问密码与二维码")
                            .font(.system(size: 11.5))
                            .foregroundColor(TOTKPalette.textMuted)
                    }
                    Spacer()
                    Image(systemName: model.lanEnabled ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundColor(model.lanEnabled ? TOTKPalette.zonaiCyan : Color.white.opacity(0.32))
                }
                .padding(14)
                .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            .modifier(TOTKActiveGlowModifier(active: model.lanEnabled, cornerRadius: 14))

            if model.lanEnabled {
                passwordCard
                addressesAndQrCard
            }

            sectionTitle("扩展工具")
            let cols = Array(repeating: GridItem(.flexible(), spacing: 10), count: isCompactDrawer ? 1 : 2)
            LazyVGrid(columns: cols, spacing: 10) {
                webToolCard(title: "蓝图库", subtitle: "左纳乌机械蓝图预览与管理", icon: "cube.transparent") {
                    withAnimation(.spring(response: 0.26, dampingFraction: 0.84)) {
                        model.showConnectPanel = false
                        model.activeTab = .blueprints
                    }
                }
                webToolCard(title: "存档编辑", subtitle: "本地存档安全读写与校验", icon: "externaldrive.badge.checkmark") {
                    onOpenWeb("save")
                }
            }
        }
    }

    private var passwordCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("8 位访问密码")
                .font(.system(size: 11.5, weight: .medium))
                .foregroundColor(TOTKPalette.textMuted)

            HStack(spacing: 10) {
                Text(formattedCode(model.lanCode))
                    .font(.system(size: isDrawer ? 22 : 26, weight: .bold, design: .monospaced))
                    .foregroundColor(TOTKPalette.warmGold)
                    .kerning(2)

                Spacer()

                Button("复制") { model.copyLanCode() }
                    .buttonStyle(.plain)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.purahBlue)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(TOTKPalette.purahBlue.opacity(0.15)))

                Button("更换") { model.rotateLanCode() }
                    .buttonStyle(.plain)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(Capsule().fill(Color.white.opacity(0.12)))
            }
        }
        .padding(13)
        .totkLightGlassCard(cornerRadius: 14)
    }

    private var addressesAndQrCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            if model.lanUrls.isEmpty {
                Text("未检测到可用局域网或 Tailscale 接口")
                    .font(.system(size: 12.5))
                    .foregroundColor(TOTKPalette.textMuted)
            } else {
                ForEach(model.lanUrls, id: \.self) { url in
                    let isTail = model.tailscaleUrls.contains(url)
                    let selected = model.selectedQrUrl == url
                    HStack(spacing: 8) {
                        Button { model.selectQrUrl(url) } label: {
                            HStack(spacing: 8) {
                                Text(isTail ? "Tailscale" : "局域网")
                                    .font(.system(size: 10.5, weight: .bold))
                                    .foregroundColor(isTail ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue)
                                    .padding(.horizontal, 7)
                                    .padding(.vertical, 3)
                                    .background(Capsule().fill((isTail ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue).opacity(0.16)))
                                Text(url)
                                    .font(.system(size: 11.5, design: .monospaced))
                                    .foregroundColor(TOTKPalette.textPrimary)
                                    .lineLimit(1)
                                    .truncationMode(.middle)
                                Spacer()
                            }
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)

                        Button("复制") { model.copyUrl(url) }
                            .buttonStyle(.plain)
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(TOTKPalette.warmGold)
                    }
                    .padding(9)
                    .modifier(TOTKActiveGlowModifier(active: selected, cornerRadius: 10))
                }

                if let qr = model.qrImage {
                    HStack {
                        Spacer()
                        Image(nsImage: qr)
                            .interpolation(.none)
                            .resizable()
                            .frame(width: 148, height: 148)
                            .padding(8)
                            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white))
                        Spacer()
                    }
                    .padding(.top, 4)
                }
            }
        }
        .padding(13)
        .totkLightGlassCard(cornerRadius: 14)
    }

    private func webToolCard(title: String, subtitle: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: icon)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(TOTKPalette.purahBlue)
                    .frame(width: 32, height: 32)
                    .background(RoundedRectangle(cornerRadius: 9, style: .continuous).fill(TOTKPalette.purahBlue.opacity(0.14)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(TOTKPalette.textPrimary)
                    Text(subtitle)
                        .font(.system(size: 11))
                        .foregroundColor(TOTKPalette.textMuted)
                        .lineLimit(1)
                }
                Spacer()
                Image(systemName: "arrow.up.right")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(TOTKPalette.textMuted)
            }
            .padding(11)
            .totkLightGlassCard(cornerRadius: 14)
            .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    // MARK: - 辅助方法
    private func sectionTitle(_ title: String, subtitle: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.system(size: 14, weight: .bold))
                .foregroundColor(TOTKPalette.warmGold)
            if let subtitle {
                Text(subtitle)
                    .font(.system(size: 11.5))
                    .foregroundColor(TOTKPalette.purahBlue.opacity(0.92))
            }
        }
    }

    private func layerTitle(_ layer: String) -> String {
        switch layer {
        case "sky": return "天空"
        case "depths": return "地底"
        default: return "地表"
        }
    }

    private func formattedCode(_ code: String) -> String {
        guard code.count == 8 else { return code }
        return "\(code.prefix(4)) \(code.suffix(4))"
    }

    private func modeTitle(_ mode: String) -> String {
        switch mode {
        case "native": return "原生画质"
        case "metalfx": return "MetalFX 超分"
        case "native4k": return "原生 4K"
        case "mfx5k": return "MetalFX 5K"
        case "native5k": return "原生 5K"
        default: return mode
        }
    }

    private func modeDesc(_ mode: String) -> String {
        switch mode {
        case "native": return "按基础分辨率输出"
        case "metalfx": return "MetalFX 锐化超分"
        case "native4k": return "3840×2160 扩容"
        case "mfx5k": return "4K 放大至 5K"
        case "native5k": return "5120×2880 扩容"
        default: return ""
        }
    }
}

// MARK: - 页签 3：纯原生 SwiftUI「许愿台」与属性/天气控制台（直连 NS2Console，绝不打开地图网页）
struct NS2WishConsoleView: View {
    @ObservedObject var model: NS2ControlModel
    let isDrawer: Bool
    let isWideDrawer: Bool

    private var isCompactDrawer: Bool { isDrawer && !isWideDrawer }

    private var filteredWishItems: [NS2WishCatalogEntry] {
        let q = model.wishSearch.trimmingCharacters(in: .whitespacesAndNewlines)
        return model.wishItems.filter { item in
            if model.wishOnlySpawnable && !item.spawnable { return false }
            if model.wishCategory != .all && item.category != model.wishCategory.rawValue { return false }
            if !q.isEmpty {
                return item.name.localizedCaseInsensitiveContains(q)
                    || item.actor.localizedCaseInsensitiveContains(q)
            }
            return true
        }
    }

    var body: some View {
        ScrollView(.vertical, showsIndicators: true) {
            VStack(alignment: .leading, spacing: 14) {
                statusBanner

                attributesAndWeatherDisclosure

                wishCatalogSection
            }
            .padding(isDrawer ? 14 : 22)
            .frame(maxWidth: isDrawer ? .infinity : 980, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .onAppear {
            model.loadWishCatalogIfNeeded()
        }
    }

    // MARK: - 实时连接状态横幅
    private var statusBanner: some View {
        HStack(spacing: 10) {
            Circle()
                .fill(model.consoleConnected && model.capSpawn ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue)
                .frame(width: 8, height: 8)
                .shadow(color: (model.consoleConnected && model.capSpawn ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue).opacity(0.7), radius: 4)

            VStack(alignment: .leading, spacing: 2) {
                Text(statusHeadline)
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                Text(statusDetail)
                    .font(.system(size: 11))
                    .foregroundColor(TOTKPalette.textMuted)
                    .lineLimit(2)
            }

            Spacer(minLength: 4)

            if model.wishCatalogLoaded {
                Text("可生成 \(model.spawnableWishCount)/\(model.wishItems.count)")
                    .font(.system(size: 10.5, weight: .semibold, design: .monospaced))
                    .foregroundColor(TOTKPalette.warmGold)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(Color.white.opacity(0.08)))
            }
        }
        .padding(12)
        .totkLightGlassCard(cornerRadius: 16)
    }

    private var statusHeadline: String {
        if model.consoleConnected && model.capSpawn {
            return "女神许愿台已就绪"
        }
        if model.consoleConnected {
            return "控制台已连接 · 等待许愿组件就绪"
        }
        if model.gameRunning {
            return "游戏运行中 · 等待读取存档"
        }
        return "离线浏览模式 · 未连接游戏"
    }

    private var statusDetail: String {
        if model.consoleConnected && model.capSpawn {
            return "点击物品即可在林克前方生成（每次 1 件，间隔 1 秒）"
        }
        if model.consoleConnected {
            return "请返回游戏主画面，确保已读档并加载场景"
        }
        if model.gameRunning {
            return "读取存档进入海拉鲁后自动启用一键许愿、属性编辑与天气控制"
        }
        return "可先搜索浏览简体中文目录；启动游戏并读档后即可实时许愿"
    }

    // MARK: - 可折叠属性与气象控制台
    private var attributesAndWeatherDisclosure: some View {
        DisclosureGroup(isExpanded: $model.showConsoleStats) {
            VStack(alignment: .leading, spacing: 12) {
                if !model.consoleConnected {
                    Text("读取存档并进入游戏画面后，可在此实时修改/锁定生命、精力、卢比及切换天气。")
                        .font(.system(size: 11.5))
                        .foregroundColor(TOTKPalette.textMuted)
                        .padding(.top, 4)
                } else {
                    statsControlCard
                    weatherControlCard
                }
            }
            .padding(.top, 8)
        } label: {
            HStack(spacing: 8) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 12.5, weight: .semibold))
                    .foregroundColor(TOTKPalette.warmGold)
                Text("属性与天气控制台")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(TOTKPalette.warmGold)

                Text(model.consoleConnected ? "在线" : "未读档")
                    .font(.system(size: 10.5, weight: .semibold))
                    .foregroundColor(model.consoleConnected ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                    .padding(.horizontal, 7)
                    .padding(.vertical, 2)
                    .background(Capsule().fill((model.consoleConnected ? TOTKPalette.zonaiCyan : Color.white).opacity(0.12)))

                Spacer()
            }
        }
        .accentColor(TOTKPalette.warmGold)
        .padding(12)
        .totkLightGlassCard(cornerRadius: 16)
    }

    private var statsControlCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            // 当前生命（四分之一颗心）
            statSliderRow(
                title: "当前生命",
                valueText: String(format: "%.2g / %.2g 颗", model.statLife / 4.0, model.statMaxLife / 4.0),
                value: $model.statLife,
                range: 1...max(4, model.statMaxLife),
                step: 1,
                locked: model.lockLife,
                lockField: "life"
            ) {
                model.updateStat(field: "life", value: round(model.statLife))
            }

            // 生命上限（整颗心，4 的倍数）
            statSliderRow(
                title: "生命上限",
                valueText: "\(Int(model.statMaxLife) / 4) 颗",
                value: $model.statMaxLife,
                range: 4...160,
                step: 4,
                locked: model.lockMaxLife,
                lockField: "max_life"
            ) {
                let snapped = max(4, min(160, (Int(round(model.statMaxLife)) / 4) * 4))
                model.statMaxLife = Double(snapped)
                if model.statLife > model.statMaxLife {
                    model.statLife = model.statMaxLife
                }
                model.updateStat(field: "max_life", value: Double(snapped))
            }

            // 当前精力
            statSliderRow(
                title: "当前精力",
                valueText: String(format: "%.1f / %.1f 圈", model.statStamina / 1000.0, model.statMaxStamina / 1000.0),
                value: $model.statStamina,
                range: 0...max(1000, model.statMaxStamina),
                step: 50,
                locked: model.lockStamina,
                lockField: "stamina"
            ) {
                model.updateStat(field: "stamina", value: model.statStamina)
            }

            // 精力上限
            statSliderRow(
                title: "精力上限",
                valueText: String(format: "%.1f 圈", model.statMaxStamina / 1000.0),
                value: $model.statMaxStamina,
                range: 1000...3000,
                step: 200,
                locked: nil,
                lockField: nil
            ) {
                if model.statStamina > model.statMaxStamina {
                    model.statStamina = model.statMaxStamina
                }
                model.updateStat(field: "max_stamina", value: model.statMaxStamina)
            }

            // 卢比
            HStack(spacing: 8) {
                Text("卢比")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                    .frame(width: 56, alignment: .leading)

                TextField("0 ~ 999999", text: $model.statRupeesText)
                    .textFieldStyle(.plain)
                    .font(.system(size: 12, design: .monospaced))
                    .foregroundColor(TOTKPalette.textPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Capsule().fill(Color.white.opacity(0.08)))
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.16), lineWidth: 0.75))
                    .onSubmit { model.commitRupees() }

                Button("写入") {
                    model.commitRupees()
                }
                .buttonStyle(.plain)
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(TOTKPalette.warmGold)
                .padding(.horizontal, 10)
                .padding(.vertical, 5)
                .totkGlassControl(Capsule(), tint: TOTKPalette.warmGold.opacity(0.12))
                .disabled(!model.capScalars || model.consoleBusy)

                lockButton(field: "rupees", locked: model.lockRupees)
            }
        }
        .opacity(model.capScalars ? 1 : 0.55)
    }

    private func statSliderRow(
        title: String,
        valueText: String,
        value: Binding<Double>,
        range: ClosedRange<Double>,
        step: Double,
        locked: Bool?,
        lockField: String?,
        onCommit: @escaping () -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                Spacer()
                Text(valueText)
                    .font(.system(size: 11.5, weight: .medium, design: .monospaced))
                    .foregroundColor(TOTKPalette.warmGold)
            }
            HStack(spacing: 8) {
                Slider(value: value, in: range, step: step) { editing in
                    model.setSliderDragging(editing)
                    if !editing {
                        onCommit()
                    }
                }
                .accentColor(TOTKPalette.zonaiCyan)
                .disabled(!model.capScalars || model.consoleBusy)

                if let locked, let lockField {
                    lockButton(field: lockField, locked: locked)
                }
            }
        }
    }

    private func lockButton(field: String, locked: Bool) -> some View {
        Button {
            model.toggleLock(field: field, current: locked)
        } label: {
            Image(systemName: locked ? "lock.fill" : "lock.open")
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundColor(locked ? TOTKPalette.darkInk : TOTKPalette.textPrimary.opacity(0.8))
                .frame(width: 28, height: 28)
                .background(Circle().fill(locked ? TOTKPalette.warmGold : Color.white.opacity(0.10)))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .disabled(!model.capScalars || model.consoleBusy)
        .help(locked ? "解除锁定" : "锁定当前数值")
    }

    private var weatherControlCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("气象快捷切换")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary)
                Spacer()
                Button {
                    let target = (0...10).contains(model.requestedWeather) ? model.requestedWeather : 0
                    model.setWeather(target, locked: !model.weatherLocked)
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: model.weatherLocked ? "lock.fill" : "lock.open")
                            .font(.system(size: 10.5, weight: .semibold))
                        Text(model.weatherLocked ? "天气已锁定" : "锁定天气")
                            .font(.system(size: 11, weight: .semibold))
                    }
                    .foregroundColor(model.weatherLocked ? TOTKPalette.darkInk : TOTKPalette.textPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4.5)
                    .background(Capsule().fill(model.weatherLocked ? TOTKPalette.warmGold : Color.white.opacity(0.10)))
                }
                .buttonStyle(.plain)
                .disabled(!model.capWeather || model.consoleBusy)
            }

            let cols = Array(repeating: GridItem(.flexible(), spacing: 6), count: 4)
            LazyVGrid(columns: cols, spacing: 6) {
                ForEach(NS2WeatherOption.all) { opt in
                    let active = model.requestedWeather == opt.id
                    Button {
                        model.setWeather(opt.id, locked: opt.id == 99 ? false : model.weatherLocked)
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: opt.symbol)
                                .font(.system(size: 11))
                            Text(opt.title)
                                .font(.system(size: 11, weight: active ? .bold : .medium))
                                .lineLimit(1)
                        }
                        .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 7)
                        .contentShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .disabled(!model.capWeather || model.consoleBusy)
                    .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 10))
                }
            }
        }
        .padding(.top, 4)
        .opacity(model.capWeather ? 1 : 0.55)
    }

    // MARK: - 许愿目录检索、分类与一键许愿网格
    private var wishCatalogSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let feedback = model.wishFeedback, !feedback.isEmpty {
                HStack(spacing: 8) {
                    Image(systemName: feedbackIcon)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(feedbackColor)
                    Text(feedback)
                        .font(.system(size: 12, weight: .medium))
                        .foregroundColor(TOTKPalette.textPrimary)
                    Spacer()
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .background(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(feedbackColor.opacity(0.14))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .strokeBorder(feedbackColor.opacity(0.45), lineWidth: 0.9)
                )
            }

            HStack(spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundColor(TOTKPalette.placeholder)
                    ZStack(alignment: .leading) {
                        if model.wishSearch.isEmpty {
                            Text("搜索简体中文物品名或 Actor ID…")
                                .font(.system(size: 12.5))
                                .foregroundColor(TOTKPalette.placeholder)
                                .shadow(color: Color.black.opacity(0.45), radius: 1, x: 0, y: 1)
                                .allowsHitTesting(false)
                        }
                        TextField("", text: $model.wishSearch)
                            .textFieldStyle(.plain)
                            .font(.system(size: 12.5))
                            .foregroundColor(TOTKPalette.textPrimary)
                    }
                    if !model.wishSearch.isEmpty {
                        Button { model.wishSearch = "" } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 13))
                                .foregroundColor(TOTKPalette.textMuted)
                                .frame(width: 28, height: 28)
                                .contentShape(Circle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 12)
                .frame(minHeight: 40)
                .background(Capsule().fill(Color.white.opacity(0.11)))
                .overlay(Capsule().strokeBorder(Color.white.opacity(0.24), lineWidth: 0.85))

                Button {
                    model.wishOnlySpawnable.toggle()
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: model.wishOnlySpawnable ? "checkmark.circle.fill" : "circle")
                            .font(.system(size: 11.5))
                            .foregroundColor(model.wishOnlySpawnable ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                        Text("仅可生成")
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(TOTKPalette.textPrimary)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .totkGlassControl(Capsule())
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(NS2WishCategory.allCases) { cat in
                        let selected = model.wishCategory == cat
                        Button {
                            withAnimation(.spring(response: 0.22, dampingFraction: 0.85)) {
                                model.wishCategory = cat
                            }
                        } label: {
                            Text(cat.title)
                                .font(.system(size: 12, weight: selected ? .bold : .medium))
                                .foregroundColor(selected ? TOTKPalette.darkInk : TOTKPalette.textPrimary.opacity(0.90))
                                .padding(.horizontal, 13)
                                .frame(minHeight: 34)
                                .background(Capsule().fill(selected ? TOTKPalette.warmGold : Color.white.opacity(0.11)))
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.vertical, 1)
            }

            if let err = model.wishCatalogError {
                Text("目录读取失败：\(err)")
                    .font(.system(size: 12.5))
                    .foregroundColor(TOTKPalette.coralWarn)
                    .padding(.vertical, 18)
            } else if !model.wishCatalogLoaded {
                Text("正在加载简体中文许愿目录…")
                    .font(.system(size: 12.5))
                    .foregroundColor(TOTKPalette.textMuted)
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(.vertical, 24)
            } else {
                let items = filteredWishItems
                let shown = Array(items.prefix(120))
                if shown.isEmpty {
                    Text("没有匹配的许愿物品")
                        .font(.system(size: 13))
                        .foregroundColor(TOTKPalette.textMuted)
                        .frame(maxWidth: .infinity, alignment: .center)
                        .padding(.vertical, 24)
                } else {
                    HStack {
                        Text("共 \(items.count) 项" + (items.count > shown.count ? "（当前展示前 \(shown.count) 项，输入关键词缩小范围）" : ""))
                            .font(.system(size: 11))
                            .foregroundColor(TOTKPalette.textMuted)
                        Spacer()
                    }

                    let cols = Array(repeating: GridItem(.flexible(), spacing: 8), count: isCompactDrawer ? 2 : 3)
                    LazyVGrid(columns: cols, spacing: 8) {
                        ForEach(shown) { entry in
                            wishItemCard(entry)
                        }
                    }
                }
            }
        }
    }

    private func wishItemCard(_ entry: NS2WishCatalogEntry) -> some View {
        let isPending = model.wishPendingId == entry.id
        let canSend = entry.spawnable && model.consoleConnected && model.capSpawn && !model.wishBusy && !model.wishCooldown

        return Button {
            model.sendWish(entry)
        } label: {
            VStack(alignment: .leading, spacing: 5) {
                HStack(alignment: .top, spacing: 6) {
                    Text(entry.name)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(entry.spawnable ? TOTKPalette.textPrimary : TOTKPalette.textMuted)
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    if isPending {
                        Image(systemName: "hourglass")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(TOTKPalette.zonaiCyan)
                    } else if entry.spawnable {
                        Image(systemName: entry.delivery == "chest" ? "shippingbox.fill" : "sparkles")
                            .font(.system(size: 11.5, weight: .semibold))
                            .foregroundColor(canSend ? TOTKPalette.warmGold : TOTKPalette.textMuted.opacity(0.65))
                    }
                }

                if entry.spawnable {
                    Text(entry.delivery == "chest" ? "\(entry.categoryTitle) · 宝箱领取" : entry.categoryTitle)
                        .font(.system(size: 10.5))
                        .foregroundColor(TOTKPalette.textMuted)
                        .lineLimit(1)
                } else {
                    Text(entry.reason)
                        .font(.system(size: 10.5))
                        .foregroundColor(TOTKPalette.coralWarn.opacity(0.88))
                        .lineLimit(2)
                }
            }
            .padding(.horizontal, 11)
            .padding(.vertical, 9)
            .frame(maxWidth: .infinity, minHeight: 54, alignment: .leading)
            .contentShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!canSend)
        .opacity(entry.spawnable ? (canSend || isPending ? 1.0 : 0.72) : 0.48)
        .modifier(TOTKActiveGlowModifier(active: isPending, cornerRadius: 13))
    }

    private var feedbackIcon: String {
        switch model.wishFeedbackKind {
        case "granted": return "checkmark.circle.fill"
        case "unconfirmed": return "exclamationmark.circle.fill"
        case "error": return "xmark.octagon.fill"
        default: return "sparkles"
        }
    }

    private var feedbackColor: Color {
        switch model.wishFeedbackKind {
        case "granted": return TOTKPalette.zonaiCyan
        case "unconfirmed": return TOTKPalette.warmGold
        case "error": return TOTKPalette.coralWarn
        default: return TOTKPalette.purahBlue
        }
    }
}


// MARK: - 独立液态玻璃浮窗内容视图（供 NS2FloatingOverlay 多浮窗管理器复用，零 @State）

struct NS2StandaloneRouteView: View {
    let initialRegionId: Int?
    let onRouteMessage: ([String: Any]) -> Void
    let onWebViewReady: (WKWebView) -> Void

    var body: some View {
        let items: [URLQueryItem] = {
            var q = [
                URLQueryItem(name: "embed", value: "1"),
                URLQueryItem(name: "standalone", value: "route")
            ]
            if let initialRegionId {
                q.append(URLQueryItem(name: "stepguide", value: String(initialRegionId)))
            }
            return q
        }()

        NS2InlineWebView(
            path: "/",
            queryItems: items,
            onBridgeMessage: onRouteMessage,
            onWebViewReady: onWebViewReady
        )
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct NS2StandaloneCheatsView: View {
    @ObservedObject var model: NS2ControlModel

    private var filteredCheats: [NS2CheatItem] {
        let q = model.cheatSearch.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return model.cheats }
        return model.cheats.filter {
            $0.displayName.localizedCaseInsensitiveContains(q) || $0.name.localizedCaseInsensitiveContains(q)
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            compactFpsLockStrip
                .padding(.horizontal, 14)
                .padding(.top, 4)
                .padding(.bottom, 8)

            ScrollView(.vertical, showsIndicators: true) {
                VStack(alignment: .leading, spacing: 12) {
                    toolbar

                    let filtered = filteredCheats
                    if filtered.isEmpty {
                        Text("没有匹配的金手指条目")
                            .font(.system(size: 13))
                            .foregroundColor(TOTKPalette.textMuted)
                            .frame(maxWidth: .infinity, alignment: .center)
                            .padding(.vertical, 28)
                    } else {
                        let cols = Array(repeating: GridItem(.flexible(), spacing: 10), count: 2)
                        ForEach(NS2CheatCategory.allCases) { category in
                            let items = filtered.filter { $0.category == category }
                            if !items.isEmpty {
                                VStack(alignment: .leading, spacing: 8) {
                                    HStack(spacing: 6) {
                                        Text(category.rawValue)
                                            .font(.system(size: 12.5, weight: .bold))
                                            .foregroundColor(TOTKPalette.warmGold)
                                        Text("\(items.filter(\.enabled).count)/\(items.count)")
                                            .font(.system(size: 11, weight: .semibold, design: .monospaced))
                                            .foregroundColor(TOTKPalette.textMuted)
                                    }
                                    LazyVGrid(columns: cols, spacing: 10) {
                                        ForEach(items) { item in
                                            cheatCard(item)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, 14)
                .padding(.bottom, 16)
            }
        }
        .onAppear {
            model.startPolling()
        }
    }

    private var compactFpsLockStrip: some View {
        HStack(spacing: 6) {
            Text("锁帧")
                .font(.system(size: 11.5, weight: .bold))
                .foregroundColor(TOTKPalette.warmGold)

            ForEach([("auto", "自动"), ("0", "不限"), ("30", "30"), ("40", "40"), ("60", "60")], id: \.0) { val, title in
                let active = model.fpsLock == val
                Button {
                    model.updateFpsLock(val)
                } label: {
                    Text(title)
                        .font(.system(size: 11.5, weight: active ? .bold : .medium))
                        .foregroundColor(active ? TOTKPalette.darkInk : TOTKPalette.textPrimary)
                        .padding(.horizontal, 10)
                        .frame(minHeight: 34)
                        .background(Capsule().fill(active ? TOTKPalette.zonaiCyan : Color.white.opacity(0.10)))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .disabled(model.settingsBusy || model.mfxLockActive)
            }
            Spacer(minLength: 0)
        }
        .opacity(model.mfxLockActive ? 0.55 : 1)
    }

    private var toolbar: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 8) {
                HStack(spacing: 6) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 12.5, weight: .medium))
                        .foregroundColor(TOTKPalette.placeholder)
                    ZStack(alignment: .leading) {
                        if model.cheatSearch.isEmpty {
                            Text("搜索金手指名称…")
                                .font(.system(size: 12.5))
                                .foregroundColor(TOTKPalette.placeholder)
                                .shadow(color: Color.black.opacity(0.45), radius: 1, x: 0, y: 1)
                                .allowsHitTesting(false)
                        }
                        TextField("", text: $model.cheatSearch)
                            .textFieldStyle(.plain)
                            .font(.system(size: 12.5))
                            .foregroundColor(TOTKPalette.textPrimary)
                    }
                    if !model.cheatSearch.isEmpty {
                        Button { model.cheatSearch = "" } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.system(size: 13))
                                .foregroundColor(TOTKPalette.textMuted)
                                .frame(width: 28, height: 28)
                                .contentShape(Circle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 12)
                .frame(minHeight: 40)
                .background(Capsule().fill(Color.white.opacity(0.10)))
                .overlay(Capsule().strokeBorder(Color.white.opacity(0.22), lineWidth: 0.85))

                Button {
                    model.disableAllCheats()
                } label: {
                    Text(model.cheatBatchBusy ? "关闭中…" : "一键全关")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(model.enabledCheatCount > 0 ? TOTKPalette.warmGold : TOTKPalette.textMuted)
                        .padding(.horizontal, 14)
                        .frame(minHeight: 40)
                        .contentShape(Capsule())
                }
                .totkGlassControl(Capsule())
                .buttonStyle(.plain)
                .disabled(model.enabledCheatCount == 0 || model.cheatBatchBusy)
            }

            HStack(spacing: 8) {
                Text("已开 \(model.enabledCheatCount) / \(model.totalCheatCount)")
                    .font(.system(size: 11.5, weight: .semibold, design: .monospaced))
                    .foregroundColor(model.enabledCheatCount > 0 ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill(Color.white.opacity(0.10)))

                Text(model.cheatsOffline ? "启动前预设" : "实时同步")
                    .font(.system(size: 11.5, weight: .semibold))
                    .foregroundColor(model.cheatsOffline ? TOTKPalette.purahBlue : TOTKPalette.zonaiCyan)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 4)
                    .background(Capsule().fill((model.cheatsOffline ? TOTKPalette.purahBlue : TOTKPalette.zonaiCyan).opacity(0.16)))

                Spacer()
            }
        }
    }

    private func cheatCard(_ item: NS2CheatItem) -> some View {
        let isPending = model.pendingCheatId == item.id
        return Button {
            model.toggleCheat(item)
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                HStack(alignment: .center, spacing: 8) {
                    Text(item.displayName)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(item.enabled ? Color.white : TOTKPalette.textPrimary.opacity(0.92))
                        .multilineTextAlignment(.leading)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)

                    Image(systemName: item.enabled ? "checkmark.circle.fill" : "circle")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundColor(item.enabled ? TOTKPalette.zonaiCyan : Color.white.opacity(0.28))
                }

                if isPending || !item.available {
                    Text(isPending ? "同步中…" : item.problem)
                        .font(.system(size: 10.5, weight: .medium))
                        .foregroundColor(isPending ? TOTKPalette.zonaiCyan : TOTKPalette.textMuted)
                        .lineLimit(1)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 50, alignment: .leading)
            .contentShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(!item.available || model.cheatBatchBusy || isPending)
        .opacity(item.available ? 1 : 0.45)
        .modifier(TOTKActiveGlowModifier(active: item.enabled, cornerRadius: 14))
    }
}

struct NS2StandaloneBlueprintsView: View {
    var body: some View {
        NS2InlineWebView(
            path: "/blueprints.html",
            queryItems: [URLQueryItem(name: "embed", value: "1")]
        )
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct NS2StandaloneGraphicsView: View {
    @ObservedObject var model: NS2ControlModel

    private static let languageOptions: [(String, String)] = [
        ("zh-Hans", "简体中文"), ("zh-Hant", "繁體中文"), ("en-US", "English"), ("ja", "日本語"),
        ("ko", "한국어"), ("fr", "Français"), ("de", "Deutsch"), ("es", "Español"),
        ("it", "Italiano"), ("nl", "Nederlands"), ("ru", "Русский"), ("pt-BR", "Português")
    ]

    var body: some View {
        ScrollView(.vertical, showsIndicators: true) {
            VStack(alignment: .leading, spacing: 15) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("实时锁帧")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(TOTKPalette.warmGold)
                    Text(model.mfxLockActive ? "MetalFX 补帧接管中，暂不可手动覆盖" : "无需重启游戏，实时生效")
                        .font(.system(size: 11.5))
                        .foregroundColor(TOTKPalette.purahBlue.opacity(0.95))
                }

                optionGroup(
                    label: nil,
                    options: [("auto", "自动"), ("0", "不限"), ("30", "30 FPS"), ("40", "40 FPS"), ("60", "60 FPS")],
                    selected: model.fpsLock,
                    disabled: model.settingsBusy || model.mfxLockActive
                ) { model.updateFpsLock($0) }

                VStack(alignment: .leading, spacing: 10) {
                    Text("场景预设")
                        .font(.system(size: 13.5, weight: .bold))
                        .foregroundColor(TOTKPalette.warmGold)
                    presetCards
                }

                DisclosureGroup(isExpanded: $model.showRestartSettings) {
                    VStack(alignment: .leading, spacing: 12) {
                        optionGroup(
                            label: "基础渲染分辨率",
                            options: [
                                ("1280x720", "1280×720"),
                                ("2048x1152", "2048×1152"),
                                ("2560x1440", "2560×1440")
                            ],
                            selected: model.resolution,
                            disabled: model.settingsBusy
                        ) { model.updateSetting("resolution", value: $0) }

                        optionGroup(
                            label: "目标帧率",
                            options: [("30", "30 Hz"), ("40", "40 Hz"), ("60", "60 Hz"), ("90", "90 Hz"), ("120", "120 Hz")],
                            selected: model.fps,
                            disabled: model.settingsBusy
                        ) { model.updateSetting("fps", value: $0) }

                        VStack(alignment: .leading, spacing: 6) {
                            Text("画质模式（4K/5K 会覆盖基础分辨率）")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(TOTKPalette.textMuted)
                            graphicsModeGrid
                        }

                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("游戏语言")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(TOTKPalette.textPrimary)
                                Text("下次启动游戏生效")
                                    .font(.system(size: 11))
                                    .foregroundColor(TOTKPalette.textMuted)
                            }
                            Spacer()
                            Picker("", selection: Binding(
                                get: { model.language },
                                set: { model.updateSetting("language", value: $0) }
                            )) {
                                ForEach(Self.languageOptions, id: \.0) { code, label in
                                    Text(label).tag(code)
                                }
                            }
                            .labelsHidden()
                            .frame(width: 145)
                            .disabled(model.settingsBusy)
                        }
                        .padding(12)
                        .totkLightGlassCard(cornerRadius: 14)
                    }
                    .padding(.top, 10)
                } label: {
                    HStack(spacing: 8) {
                        Text("启动前画质与语言配置")
                            .font(.system(size: 13.5, weight: .bold))
                            .foregroundColor(TOTKPalette.warmGold)
                        if model.gameRunning {
                            Text("需重启生效")
                                .font(.system(size: 10.5, weight: .semibold))
                                .foregroundColor(TOTKPalette.purahBlue)
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(Capsule().fill(TOTKPalette.purahBlue.opacity(0.16)))
                        }
                        Spacer()
                    }
                }
                .accentColor(TOTKPalette.warmGold)
            }
            .padding(14)
        }
        .onAppear {
            model.startPolling()
        }
    }

    private var presetCards: some View {
        let mfx = model.preferredMetalFXMode
        let ecoActive = model.resolution == "1280x720" && model.graphicsMode == mfx && model.fps == "60" && (model.fpsLock == "60" || model.mfxLockActive)
        let balActive = model.resolution == "2048x1152" && model.graphicsMode == mfx && model.fps == "60" && (model.fpsLock == "auto" || model.mfxLockActive)
        let maxMode = model.bestHighResMode
        let maxActive = maxMode != nil && model.graphicsMode == maxMode && model.fps == "60"

        return VStack(spacing: 8) {
            presetButton(title: "低温省电 / iPad 甜点", detail: "720p · \(mfx.uppercased()) · 锁 60", active: ecoActive) {
                model.applyPreset("eco")
            }
            presetButton(title: "NS2 原生均衡", detail: "1152p · \(mfx.uppercased()) · 自动锁帧", active: balActive) {
                model.applyPreset("balanced")
            }
            if let high = maxMode {
                presetButton(title: "桌面满血 4K/5K", detail: "\(modeTitle(high)) · 60Hz", active: maxActive) {
                    model.applyPreset("max")
                }
            }
        }
    }

    private func presetButton(title: String, detail: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text(title)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                    Text(detail)
                        .font(.system(size: 11))
                        .foregroundColor(TOTKPalette.textMuted)
                }
                Spacer()
                if active {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 15))
                        .foregroundColor(TOTKPalette.zonaiCyan)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
            .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
        .disabled(model.settingsBusy)
        .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 12))
    }

    private var graphicsModeGrid: some View {
        let cols = Array(repeating: GridItem(.flexible(), spacing: 8), count: 2)
        return LazyVGrid(columns: cols, spacing: 8) {
            ForEach(model.availableModes, id: \.self) { mode in
                let active = model.graphicsMode == mode
                Button {
                    model.updateGraphicsMode(mode)
                } label: {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(modeTitle(mode))
                            .font(.system(size: 12.5, weight: .semibold))
                            .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                        Text(modeDesc(mode))
                            .font(.system(size: 10.5))
                            .foregroundColor(TOTKPalette.textMuted)
                            .lineLimit(1)
                    }
                    .padding(10)
                    .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                    .contentShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
                }
                .buttonStyle(.plain)
                .disabled(model.settingsBusy)
                .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 11))
            }
        }
    }

    private func optionGroup(
        label: String?,
        options: [(String, String)],
        selected: String,
        disabled: Bool,
        onSelect: @escaping (String) -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if let label {
                Text(label)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(TOTKPalette.textMuted)
            }
            let cols = [GridItem(.adaptive(minimum: 74), spacing: 8)]
            LazyVGrid(columns: cols, spacing: 8) {
                ForEach(options, id: \.0) { value, title in
                    let active = selected == value
                    Button {
                        onSelect(value)
                    } label: {
                        Text(title)
                            .font(.system(size: 12.5, weight: active ? .semibold : .medium))
                            .foregroundColor(active ? TOTKPalette.warmGold : TOTKPalette.textPrimary)
                            .lineLimit(1)
                            .padding(.horizontal, 10)
                            .frame(maxWidth: .infinity, minHeight: 40)
                            .contentShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    .disabled(disabled)
                    .opacity(disabled && !active ? 0.52 : 1)
                    .modifier(TOTKActiveGlowModifier(active: active, cornerRadius: 11))
                }
            }
        }
    }

    private func modeTitle(_ mode: String) -> String {
        switch mode {
        case "native": return "原生画质"
        case "metalfx": return "MetalFX 超分"
        case "native4k": return "原生 4K"
        case "mfx5k": return "MetalFX 5K"
        case "native5k": return "原生 5K"
        default: return mode
        }
    }

    private func modeDesc(_ mode: String) -> String {
        switch mode {
        case "native": return "按基础分辨率输出"
        case "metalfx": return "MetalFX 锐化超分"
        case "native4k": return "3840×2160 扩容"
        case "mfx5k": return "4K 放大至 5K"
        case "native5k": return "5120×2880 扩容"
        default: return ""
        }
    }
}

struct NS2StandaloneQRView: View {
    @ObservedObject var model: NS2ControlModel

    private var formattedCode: String {
        let code = model.lanCode
        guard code.count == 8 else { return code }
        return "\(code.prefix(4)) \(code.suffix(4))"
    }

    var body: some View {
        VStack(spacing: 14) {
            if !model.lanEnabled {
                Spacer()
                Image(systemName: "qrcode.viewfinder")
                    .font(.system(size: 52, weight: .light))
                    .foregroundColor(TOTKPalette.zonaiCyan)
                    .shadow(color: TOTKPalette.zonaiCyan.opacity(0.45), radius: 14)

                VStack(spacing: 6) {
                    Text("手机 / iPad 扫码连地图")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(TOTKPalette.textPrimary)
                    Text("开启局域网或 Tailscale 只读共享，\n隔桌举起手机一扫即看实时地图与攻略")
                        .font(.system(size: 12.5))
                        .foregroundColor(TOTKPalette.textMuted)
                        .multilineTextAlignment(.center)
                        .lineSpacing(3)
                }

                Button {
                    model.setLanShare(true)
                } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "antenna.radiowaves.left.and.right")
                            .font(.system(size: 14, weight: .bold))
                        Text("一键开启扫码共享")
                            .font(.system(size: 15, weight: .bold))
                    }
                    .foregroundColor(TOTKPalette.darkInk)
                    .padding(.horizontal, 26)
                    .frame(minHeight: 48)
                    .background(
                        Capsule().fill(
                            LinearGradient(
                                colors: [TOTKPalette.zonaiCyan, TOTKPalette.warmGold],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                    )
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .shadow(color: TOTKPalette.zonaiCyan.opacity(0.28), radius: 14, y: 6)
                .padding(.top, 6)

                Spacer()
            } else {
                Spacer(minLength: 2)

                // 超大高对比度二维码（244×244pt + 14pt 纯白安静区圆角卡片，无需滚动）
                if let qr = model.qrImage {
                    Image(nsImage: qr)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                        .frame(width: 244, height: 244)
                        .padding(14)
                        .background(
                            RoundedRectangle(cornerRadius: 20, style: .continuous)
                                .fill(Color.white)
                        )
                        .shadow(color: Color.black.opacity(0.28), radius: 16, y: 8)
                } else {
                    VStack(spacing: 8) {
                        Image(systemName: "wifi.exclamationmark")
                            .font(.system(size: 28))
                            .foregroundColor(TOTKPalette.warmGold)
                        Text("未检测到可用局域网或 Tailscale 地址")
                            .font(.system(size: 12.5))
                            .foregroundColor(TOTKPalette.textMuted)
                    }
                    .frame(width: 272, height: 272)
                    .totkLightGlassCard(cornerRadius: 20)
                }

                // 8 位访问密码（26pt 粗体暖金）+ 复制 / 更换玻璃胶囊
                VStack(spacing: 8) {
                    Text(formattedCode)
                        .font(.system(size: 26, weight: .bold, design: .monospaced))
                        .foregroundColor(TOTKPalette.warmGold)
                        .kerning(2.2)
                        .shadow(color: Color.black.opacity(0.35), radius: 2, y: 1)

                    HStack(spacing: 10) {
                        Button {
                            model.copyLanCode()
                        } label: {
                            HStack(spacing: 5) {
                                Image(systemName: "doc.on.doc")
                                    .font(.system(size: 12, weight: .semibold))
                                Text("复制密码")
                                    .font(.system(size: 12.5, weight: .semibold))
                            }
                            .foregroundColor(TOTKPalette.textPrimary)
                            .padding(.horizontal, 16)
                            .frame(minHeight: 44)
                            .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                        .totkGlassControl(Capsule(), tint: TOTKPalette.purahBlue.opacity(0.22))

                        Button {
                            model.rotateLanCode()
                        } label: {
                            HStack(spacing: 5) {
                                Image(systemName: "arrow.triangle.2.circlepath")
                                    .font(.system(size: 12, weight: .semibold))
                                Text("更换")
                                    .font(.system(size: 12.5, weight: .semibold))
                            }
                            .foregroundColor(TOTKPalette.textPrimary)
                            .padding(.horizontal, 16)
                            .frame(minHeight: 44)
                            .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                        .totkGlassControl(Capsule())
                    }
                    .totkGlassGroup(spacing: 10)
                }

                // 底部地址切换（Tailscale / 局域网）+ 关闭开关
                HStack(spacing: 8) {
                    if !model.lanUrls.isEmpty {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 6) {
                                ForEach(model.lanUrls, id: \.self) { url in
                                    let isTail = model.tailscaleUrls.contains(url)
                                    let selected = model.selectedQrUrl == url
                                    Button {
                                        model.selectQrUrl(url)
                                    } label: {
                                        Text(isTail ? "Tailscale" : "局域网")
                                            .font(.system(size: 12, weight: selected ? .bold : .medium))
                                            .foregroundColor(selected ? TOTKPalette.darkInk : TOTKPalette.textPrimary)
                                            .padding(.horizontal, 12)
                                            .frame(minHeight: 40)
                                            .background(Capsule().fill(selected ? (isTail ? TOTKPalette.zonaiCyan : TOTKPalette.warmGold) : Color.white.opacity(0.10)))
                                            .contentShape(Capsule())
                                    }
                                    .buttonStyle(.plain)
                                    .help(url)
                                }
                            }
                        }
                    } else {
                        Spacer()
                    }

                    Button {
                        model.setLanShare(false)
                    } label: {
                        Text("关闭")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(TOTKPalette.coralWarn)
                            .padding(.horizontal, 14)
                            .frame(minHeight: 40)
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                    .totkGlassControl(Capsule(), tint: TOTKPalette.coralWarn.opacity(0.16))
                }
                .padding(.top, 2)

                Spacer(minLength: 2)
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .onAppear {
            model.startPolling()
        }
    }
}
