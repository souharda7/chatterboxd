export default function Wordmark({ size = "md" }) {
  return (
    <span className={`wordmark wordmark-${size}`} aria-label="chatterboxd">
      chatterbox<span className="wordmark-d">d</span>
    </span>
  );
}