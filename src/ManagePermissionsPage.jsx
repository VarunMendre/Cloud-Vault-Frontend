import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Eye,
  Globe,
  Link,
  Loader2,
  RotateCw,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import DirectoryHeader from "./components/DirectoryHeader";
import { useAuth } from "./context/AuthContext";
import { showToast } from "./utils/showToast";

const BASE_URL = import.meta.env.VITE_BASE_URL;

function ManagePermissionsPage() {
  const { user } = useAuth();
  const { resourceType, resourceId } = useParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("shareLink");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sharedUsers, setSharedUsers] = useState([]);
  const [shareLink, setShareLink] = useState(null);
  const [linkEnabled, setLinkEnabled] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchSharedInfo = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch(
        `${BASE_URL}/share/${resourceType}/${resourceId}/shared-users`,
        { credentials: "include" }
      );

      const data = await response.json();
      if (!response.ok) {
        const message = data.error || "Failed to fetch sharing information.";
        setLoadError(message);
        showToast(message, "error");
        return;
      }

      setSharedUsers(data.sharedWith || []);
      setShareLink(data.shareLink || null);
      setLinkEnabled(Boolean(data.shareLink?.enabled));
    } catch (error) {
      console.error("Error fetching sharing information:", error);
      setLoadError("Could not load sharing settings. Please try again.");
      showToast("Could not load sharing settings. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }, [resourceId, resourceType]);

  useEffect(() => {
    fetchSharedInfo();
  }, [fetchSharedInfo]);

  const handleGenerateLink = async () => {
    try {
      const response = await fetch(
        `${BASE_URL}/share/${resourceType}/${resourceId}/share-link`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        }
      );
      const data = await response.json();

      if (response.ok) {
        setShareLink(data.shareLink);
        setLinkEnabled(true);
        showToast("Share link generated!", "success");
      } else {
        showToast(data.error || "Failed to generate link", "error");
      }
    } catch (error) {
      console.error("Error generating share link:", error);
      showToast("Error generating share link", "error");
    }
  };

  const handleDisableLink = async () => {
    try {
      const response = await fetch(
        `${BASE_URL}/share/${resourceType}/${resourceId}/share-link`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (response.ok) {
        setShareLink(null);
        setLinkEnabled(false);
        showToast("Share link disabled!", "success");
      } else {
        const data = await response.json();
        showToast(data.error || "Failed to disable link", "error");
      }
    } catch (error) {
      console.error("Error disabling share link:", error);
      showToast("Error disabling share link", "error");
    }
  };

  const handleToggleLink = async () => {
    if (linkEnabled) {
      await handleDisableLink();
    } else {
      await handleGenerateLink();
    }
  };

  const handleCopyLink = async () => {
    if (!shareLink?.url) return;

    try {
      await navigator.clipboard.writeText(shareLink.url);
      setCopiedLink(true);
      showToast("Link copied to clipboard", "success");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (error) {
      console.error("Failed to copy share link:", error);
      showToast("Could not copy the link. Copy it from the field instead.", "error");
    }
  };

  const handleRemoveAccess = async (userId) => {
    if (!confirm("Remove this user's access? They will no longer be able to view or edit this item.")) {
      return;
    }

    try {
      const response = await fetch(
        `${BASE_URL}/share/${resourceType}/${resourceId}/share/${userId}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (response.ok) {
        showToast("Access removed successfully!", "success");
        await fetchSharedInfo();
      } else {
        const data = await response.json();
        showToast(data.error || "Failed to remove access", "error");
      }
    } catch (error) {
      console.error("Error removing shared access:", error);
      showToast("Error removing access", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cv-background)] text-[var(--cv-text)]">
      <DirectoryHeader
        userName={user?.name || "Guest User"}
        userEmail={user?.email || "guest@example.com"}
        userPicture={user?.picture || ""}
        userRole={user?.role || "User"}
        subscriptionId={user?.subscriptionId}
        subscriptionStatus={user?.subscriptionStatus || "active"}
      />

      <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-24 sm:px-6 lg:px-8">
        <div className="mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-[var(--cv-text-muted)] transition-colors hover:text-[var(--cv-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)] focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
        </div>

        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--cv-border)] bg-[var(--cv-surface)] text-[var(--cv-primary)] shadow-sm">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--cv-text)] sm:text-[30px]">
                Manage sharing
              </h1>
              <p className="mt-1 max-w-2xl text-base leading-6 text-[var(--cv-text-muted)]">
                Manage the public link and people who can access this resource.
              </p>
            </div>
          </div>
          {!loading && !loadError && (
            <div className="inline-flex min-h-10 items-center gap-2 self-start rounded-lg border border-[var(--cv-border)] bg-[var(--cv-surface)] px-3 text-sm font-medium text-[var(--cv-text-muted)] sm:self-auto">
              <Users className="h-4 w-4 text-[var(--cv-primary)]" aria-hidden="true" />
              {sharedUsers.length} {sharedUsers.length === 1 ? "person" : "people"} shared
            </div>
          )}
        </header>

        <section className="overflow-hidden rounded-2xl border border-[var(--cv-border)] bg-[var(--cv-surface)] shadow-sm">
          <div
            className="grid grid-cols-2 border-b border-[var(--cv-border)] px-4 sm:flex sm:px-6"
            aria-label="Sharing settings sections"
            role="group"
          >
            <button
              type="button"
              aria-pressed={activeTab === "shareLink"}
              onClick={() => setActiveTab("shareLink")}
              className={classNames(
                "inline-flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cv-focus)] sm:min-w-40 sm:justify-start sm:px-4",
                activeTab === "shareLink"
                  ? "border-[var(--cv-primary)] text-[var(--cv-primary)]"
                  : "border-transparent text-[var(--cv-text-muted)] hover:text-[var(--cv-text)]"
              )}
            >
              <Link className="h-4 w-4" aria-hidden="true" />
              Share link
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "sharedWith"}
              onClick={() => setActiveTab("sharedWith")}
              className={classNames(
                "inline-flex min-h-12 items-center justify-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cv-focus)] sm:min-w-40 sm:justify-start sm:px-4",
                activeTab === "sharedWith"
                  ? "border-[var(--cv-primary)] text-[var(--cv-primary)]"
                  : "border-transparent text-[var(--cv-text-muted)] hover:text-[var(--cv-text)]"
              )}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Shared users
            </button>
          </div>

          {loading ? (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3 p-8" role="status" aria-live="polite">
              <Loader2 className="h-7 w-7 animate-spin text-[var(--cv-primary)] motion-reduce:animate-none" aria-hidden="true" />
              <p className="text-sm font-medium text-[var(--cv-text-muted)]">Loading sharing settings...</p>
            </div>
          ) : loadError ? (
            <div className="m-5 flex flex-col gap-4 rounded-xl border border-[var(--cv-danger)] bg-[var(--cv-danger-background)] p-5 sm:m-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cv-danger)]" aria-hidden="true" />
                <p className="text-sm leading-6 text-[var(--cv-text)]" role="alert">{loadError}</p>
              </div>
              <button
                type="button"
                onClick={fetchSharedInfo}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--cv-border)] bg-[var(--cv-surface)] px-4 text-sm font-semibold text-[var(--cv-text)] transition-colors hover:bg-[var(--cv-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)] focus-visible:ring-offset-2"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
                Try again
              </button>
            </div>
          ) : activeTab === "shareLink" ? (
            <section
              tabIndex={0}
              className="space-y-6 p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cv-focus)] sm:p-8"
            >
              <div>
                <h2 className="text-xl font-semibold text-[var(--cv-text)]">Public link</h2>
                <p className="mt-1 text-base leading-6 text-[var(--cv-text-muted)]">
                  Anyone with the link can view and download this resource.
                </p>
              </div>

              <div className="flex flex-col gap-4 rounded-xl border border-[var(--cv-border)] bg-[var(--cv-surface-muted)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--cv-surface)] text-[var(--cv-primary)]">
                    <Globe className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[var(--cv-text)]">
                      {linkEnabled ? "Link sharing is on" : "Link sharing is off"}
                    </h3>
                    <p className="mt-1 text-sm leading-5 text-[var(--cv-text-muted)]">
                      Link access is view-only. Recipients cannot modify or rename this resource.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={linkEnabled}
                  aria-label={linkEnabled ? "Disable share link" : "Enable share link"}
                  onClick={handleToggleLink}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)] focus-visible:ring-offset-2"
                >
                  <span
                    className={classNames(
                      "relative flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-150 motion-reduce:transition-none",
                      linkEnabled ? "bg-[var(--cv-primary)]" : "bg-[var(--cv-border)]"
                    )}
                  >
                    <span
                      className={classNames(
                        "h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 motion-reduce:transition-none",
                        linkEnabled ? "translate-x-5" : "translate-x-0"
                      )}
                    />
                  </span>
                </button>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[var(--cv-border)] p-4">
                <Eye className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cv-primary)]" aria-hidden="true" />
                <p className="text-sm leading-6 text-[var(--cv-text-muted)]">
                  This link grants view and download access only. Turn off the share-link toggle at any time to revoke access.
                </p>
              </div>

              {linkEnabled && shareLink?.url && (
                <div className="space-y-2">
                  <label htmlFor="share-link-url" className="block text-sm font-semibold text-[var(--cv-text)]">
                    Share link
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative min-w-0 flex-1">
                      <Link className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cv-text-muted)]" aria-hidden="true" />
                      <input
                        id="share-link-url"
                        type="text"
                        value={shareLink.url}
                        readOnly
                        className="min-h-11 w-full rounded-lg border border-[var(--cv-border)] bg-[var(--cv-surface)] py-2 pl-10 pr-3 text-sm text-[var(--cv-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className={classNames(
                        "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)] focus-visible:ring-offset-2",
                        copiedLink
                          ? "bg-[var(--cv-success)] text-white"
                          : "bg-[var(--cv-primary)] text-white hover:bg-[var(--cv-primary-hover)]"
                      )}
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      {copiedLink ? "Copied" : "Copy link"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section
              tabIndex={0}
              className="p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--cv-focus)] sm:p-8"
            >
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-[var(--cv-text)]">Shared users</h2>
                <p className="mt-1 text-base leading-6 text-[var(--cv-text-muted)]">
                  People who have been given access to this resource.
                </p>
              </div>

              {sharedUsers.length === 0 ? (
                <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--cv-border)] bg-[var(--cv-surface-muted)] px-5 py-10 text-center">
                  <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cv-surface)] text-[var(--cv-primary)]">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-[var(--cv-text)]">No shared users yet</h3>
                  <p className="mt-1 max-w-md text-sm leading-6 text-[var(--cv-text-muted)]">
                    People you share this resource with will appear here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--cv-border)] rounded-xl border border-[var(--cv-border)]">
                  {sharedUsers.map((sharedUser) => (
                    <li
                      key={sharedUser.userId}
                      className="flex min-w-0 items-center gap-3 p-3 sm:gap-4 sm:p-4"
                    >
                      {sharedUser.picture ? (
                        <img
                          src={sharedUser.picture}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-full border border-[var(--cv-border)] object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--cv-surface-muted)] text-sm font-semibold text-[var(--cv-primary)]"
                          aria-hidden="true"
                        >
                          {(sharedUser.name || sharedUser.email || "U").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--cv-text)]">
                          {sharedUser.name || "CloudVault user"}
                        </p>
                        <p className="truncate text-sm text-[var(--cv-text-muted)]">
                          {sharedUser.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveAccess(sharedUser.userId)}
                        aria-label={`Remove access for ${sharedUser.name || sharedUser.email}`}
                        title="Remove access"
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--cv-border)] text-[var(--cv-danger)] transition-colors hover:bg-[var(--cv-danger-background)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cv-focus)] focus-visible:ring-offset-2"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </section>
      </main>
    </div>
  );
}

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

export default ManagePermissionsPage;
