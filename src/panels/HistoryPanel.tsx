import { Clock, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { useAppStore } from "../stores/appStore";

export function HistoryPanel() {
  const history = useAppStore((state) => state.history);
  const historyIndex = useAppStore((state) => state.historyIndex);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const restoreHistory = useAppStore((state) => state.restoreHistory);

  return (
    <section className="panel-stack">
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Timeline</p>
          <h2>History</h2>
        </div>
        <div className="compact-actions">
          <button className="icon-button" onClick={undo} disabled={historyIndex <= 0} aria-label="Undo"><Undo2 size={17} /></button>
          <button className="icon-button" onClick={redo} disabled={historyIndex >= history.length - 1} aria-label="Redo"><Redo2 size={17} /></button>
        </div>
      </header>
      {history.length ? (
        <ol className="history-list">
          {history.map((entry, index) => (
            <li key={entry.id}>
              <button className={index === historyIndex ? "active" : ""} onClick={() => restoreHistory(index)}>
                <Clock size={15} />
                <span>{entry.label}</span>
                <time>{new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state compact">
          <RotateCcw size={28} />
          <strong>No history yet</strong>
          <p>Brush strokes and layer actions appear here.</p>
        </div>
      )}
    </section>
  );
}
