type Props = {
  message: string;
  visible: boolean;
};

export default function ToastPill({ message, visible }: Props) {
  return (
    <div className={"toast-pill " + (visible ? "visible" : "")} role="status" aria-live="polite">
      <span className="toast-mark">✓</span>
      {message}
    </div>
  );
}
