import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginWithGitHub } from "./apis/loginWithGitHub";
import { Check, Loader2 } from "lucide-react";
import "./AuthPages.css";

const GitHubCallbackHandler = () => {
  const navigate = useNavigate();
  const [loginSuccess, setLoginSuccess] = useState(false);

  useEffect(() => {
    const handleGitHubCallback = async () => {
      const url = window.location.href;
      const hasCode = url.includes("?code=");

      if (hasCode) {
        const newUrl = new URL(url);
        const code = newUrl.searchParams.get("code");
        window.history.pushState({}, null, "/"); // clean URL

        try {
          const data = await loginWithGitHub(code);
          if (data.error) {
            console.error("GitHub login error:", data.error);
            navigate("/login");
          } else {
            console.log("✅ GitHub User Data:", data);
            setLoginSuccess(true);
          }
        } catch (err) {
          console.error("GitHub login error:", err);
          navigate("/login");
        }
      }
    };

    handleGitHubCallback();
  }, [navigate]);

  useEffect(() => {
    if (!loginSuccess) return undefined;
    const timer = window.setTimeout(() => navigate("/"), 1250);
    return () => window.clearTimeout(timer);
  }, [loginSuccess, navigate]);

  return (
    <div className="auth-page auth-callback-page">
      <main className="auth-main auth-callback-main">
        <section
          className={`auth-card-scene${loginSuccess ? " is-success" : ""}`}
          aria-labelledby={loginSuccess ? "github-success-title" : "github-auth-title"}
          aria-live={loginSuccess ? "polite" : undefined}
        >
          <div className="auth-card-flipper">
            <div className="auth-card auth-card-face auth-callback-front" aria-hidden={loginSuccess}>
              <span className="auth-callback-loader" aria-hidden="true">
                <Loader2 size={30} className="animate-spin" />
              </span>
              <div>
                <h2 id="github-auth-title">Authenticating</h2>
                <p>Securing your connection to GitHub…</p>
              </div>
            </div>
            <div className="auth-card auth-card-face auth-card-back" aria-hidden={!loginSuccess}>
              <span className="auth-success-icon" aria-hidden="true">
                <Check size={34} strokeWidth={3} />
              </span>
              <div>
                <h2 id="github-success-title">You’re signed in!</h2>
                <p>Welcome back to CloudVault. Taking you to your workspace…</p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default GitHubCallbackHandler;
