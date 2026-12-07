import { Logo } from "@/components/user-menu";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center gap-4 py-5 px-3 min-vh-100"
      style={{
        background:
          "radial-gradient(ellipse 80% 60% at 50% -10%, rgb(var(--brand-rgb) / 0.18), transparent), radial-gradient(ellipse 55% 40% at 85% 15%, rgb(var(--accent2-rgb) / 0.12), transparent), var(--surface)",
      }}
    >
      <Logo />
      <div className="w-100" style={{ maxWidth: "24rem" }}>
        {children}
      </div>
      <p
        className="text-center text-muted mb-0"
        style={{ fontSize: "0.75rem", maxWidth: "28rem" }}
      >
        Turn any learning material into an interactive course, tutor, notes, quizzes and
        personalized learning experience.
      </p>
    </div>
  );
}
