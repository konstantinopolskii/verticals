// The updater's choice among GitHub's releases and the menu's Developer Builds tick, without a network or a board.
import Cocoa

@main enum UpdateBuildsCheck {
    static func main() throws {
        func release(_ tag: String) -> String { #"{"tag_name": "\#(tag)", "body": "", "assets": []}"# }
        func newest(_ json: String) throws -> String? { try Updater.newest(Data(json.utf8))?.version }
        var result: [String: Any] = [:]
        result["one"] = try newest(release("v0.7.1"))
        result["devAfterRelease"] = try newest("[\(release("v0.7.1.2")), \(release("v0.7.1.10")), \(release("v0.7.1")), \(release("v0.7.0"))]")
        result["releaseAfterDev"] = try newest("[\(release("v0.7.1.10")), \(release("v0.7.2")), \(release("v0.7.1"))]")
        result["none"] = try newest("[]") ?? ""

        let app = NSApplication.shared
        app.setActivationPolicy(.accessory)
        let delegate = AppDelegate()
        delegate.buildMenu()
        let state = FileManager.default.temporaryDirectory.appendingPathComponent("verticals-builds-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: state) }
        delegate.updater = Updater(stateDir: state)
        let defaults = UserDefaults.standard
        defer { defaults.removeObject(forKey: Updater.developerBuildsKey) }
        let menu = app.mainMenu!.items[0].submenu!
        let item = menu.items.first { $0.title == "Developer Builds" }!
        func ticked() -> Bool {
            menu.update()
            return item.state == .on
        }
        defaults.removeObject(forKey: Updater.developerBuildsKey)
        result["tickedAtFirst"] = ticked()
        delegate.updater.update { $0.version = "9.9"; $0.ready = true }
        delegate.toggleDeveloperBuilds(nil)
        result["tickedAfterClick"] = ticked()
        result["saved"] = defaults.bool(forKey: Updater.developerBuildsKey)
        result["downloadKept"] = delegate.updater.state.version != nil
        delegate.toggleDeveloperBuilds(nil)
        result["tickedAfterSecondClick"] = ticked()
        print(String(data: try JSONSerialization.data(withJSONObject: result, options: [.sortedKeys]), encoding: .utf8)!)
    }
}
