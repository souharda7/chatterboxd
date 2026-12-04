export default function ThemeToggle({ theme, onToggle }) {
  return (
    <div className="theme-toggle" role="group" aria-label="Colour theme">
      <button
        type="button"
        aria-pressed={theme === "light"}
        className={theme === "light" ? "is-on" : ""}
        onClick={() => theme !== "light" && onToggle()}
      >
        Light
      </button>
      <button
        type="button"
        aria-pressed={theme === "dark"}
        className={theme === "dark" ? "is-on" : ""}
        onClick={() => theme !== "dark" && onToggle()}
      >
        Dark
      </button>
    </div>
  );
}