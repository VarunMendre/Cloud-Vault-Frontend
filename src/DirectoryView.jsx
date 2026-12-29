import { useCallback, useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import DirectoryHeader from "./components/DirectoryHeader";
import CreateDirectoryModal from "./components/CreateDirectoryModal";
import RenameModal from "./components/RenameModal";
import DirectoryList from "./components/DirectoryList";
import ShareModal from "./components/ShareModal";
import DetailsPopup from "./components/DetailsPopup";
import ImportFromDrive from "./components/ImportFromDrive";
import { Alert, AlertTitle, AlertDescription } from "./components/lightswind/alert";
import UploadToast from "./components/UploadToast";
import DeleteConfirmationModal from "./components/DeleteConfirmationModal";
import DriveToast from "./components/DriveToast";
import ContextMenu from "./components/ContextMenu";
import "./DirectoryView.css";
import { 
  Upload,
  FolderPlus, 
  FilePlus, 
  AlertTriangle, 
  Info, 
  X,
  Folder,
  FileText,
  Image as ImageIcon,
  Video,
  Archive,
  FileCode,
  File as FileIcon,
  Search,
  Grid,
  List,
  ChevronDown,
  Home,
  Download,
  MoreVertical
} from "lucide-react";

// Helper function to format file sizes
const formatSize = (bytes) => {
  const KB = 1024;
  const MB = KB * 1024;
  const GB = MB * 1024;
  if (bytes >= GB) return (bytes / GB).toFixed(2) + " GB";
  if (bytes >= MB) return (bytes / MB).toFixed(2) + " MB";
  if (bytes >= KB) return (bytes / KB).toFixed() + " KB";
  return bytes + " B";
};

function DirectoryView() {
  const BASE_URL = import.meta.env.VITE_BASE_URL;
  const { dirId } = useParams();
  const navigate = useNavigate();

  const { user } = useAuth();

  // Displayed directory name
  const [directoryName, setDirectoryName] = useState("My Drive");
  const [path, setPath] = useState([]);

  // Lists of items
  const [directoriesList, setDirectoriesList] = useState([]);
  const [filesList, setFilesList] = useState([]);
  const [directoryStats, setDirectoryStats] = useState({});

  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // Error state
  const [errorMessage, setErrorMessage] = useState("");

  // Modal states
  const [showCreateDirModal, setShowCreateDirModal] = useState(false);
  const [newDirname, setNewDirname] = useState("New Folder");

  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameType, setRenameType] = useState(null);
  const [renameId, setRenameId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameVersion, setRenameVersion] = useState(undefined);
  const [isRenaming, setIsRenaming] = useState(false);
  const [extensionError, setExtensionError] = useState("");
  const [originalRenameValue, setOriginalRenameValue] = useState("");

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareResourceType, setShareResourceType] = useState(null);
  const [shareResourceId, setShareResourceId] = useState(null);
  const [shareResourceName, setShareResourceName] = useState("");

  // Details modal state
  const [detailsItem, setDetailsItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Uploading states
  const fileInputRef = useRef(null);
  const [uploadQueue, setUploadQueue] = useState([]);
  const [allUploads, setAllUploads] = useState([]); // Track full batch for the toast
  const [uploadStatusMap, setUploadStatusMap] = useState({});
  const [uploadErrorMap, setUploadErrorMap] = useState({});
  const cancelledUploadsRef = useRef(new Set());
  const uploadQueueRef = useRef([]);
  const [uploadXhrMap, setUploadXhrMap] = useState({});
  const [progressMap, setProgressMap] = useState({});
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedType, setDraggedType] = useState("file"); // "file" or "image"
  const [abortControllers, setAbortControllers] = useState({});
  const activeUploadsCount = useRef(0);

  // Storage refresh ref
  const refreshStorageRef = useRef(null);

  // Toast state
  const [toast, setToast] = useState({ show: false, message: "", type: "info", id: 0 });
  const showToast = useCallback((message, type = "info") => {
    setToast({ show: true, message, type, id: Date.now() + Math.random() });
  }, []);
  const dismissToast = useCallback((id) => {
    setToast((current) => current.id === id ? { ...current, show: false } : current);
  }, []);

  // Context menu
  const [activeContextMenu, setActiveContextMenu] = useState(null);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });

  // Search, view mode, and filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("list"); // "list" or "grid"
  const [sortBy, setSortBy] = useState("name"); // "name", "date", "size"

  // Details functions
  const openDetailsPopup = (item) => {
    console.log("Opening details for:", item);
    setDetailsItem(item);
    setActiveContextMenu(null);
  };

  const closeDetailsPopup = () => setDetailsItem(null);

  /**
   * Utility: handle fetch errors
   */
  async function handleFetchErrors(response) {
    if (!response.ok) {
      let errMsg = `Request failed with status ${response.status}`;
      try {
        const data = await response.json();
        if (data.error) errMsg = data.error;
      } catch (_) {
        // If JSON parsing fails, default errMsg stays
      }
      throw new Error(errMsg);
    }
    return response;
  }

  /**
   * Fetch directory contents
   */
  async function getDirectoryItems() {
    setErrorMessage("");
    setIsLoading(true);
    try {
      const response = await fetch(`${BASE_URL}/directory/${dirId || ""}`, {
        credentials: "include",
      });

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      await handleFetchErrors(response);
      const data = await response.json();

      setDirectoryName(dirId ? data.name : "My Drive");
      setPath(data.path || []);
      setDirectoriesList([...data.directories].reverse());
      setFilesList([...data.files].reverse());
      return true;
    } catch (error) {
      setErrorMessage(error.message);
      showToast(error.message, "error");
      return false;
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    getDirectoryItems();
    setActiveContextMenu(null);
  }, [dirId]);

  useEffect(() => {
    if (directoriesList.length === 0) {
      setDirectoryStats({});
      return;
    }

    const controller = new AbortController();
    const queue = [];
    const queuedIds = new Set();
    const contentsById = new Map();
    const failedIds = new Set();

    for (const directory of directoriesList) {
      if (directory.id == null) continue;
      const id = String(directory.id);
      if (!queuedIds.has(id)) {
        queuedIds.add(id);
        queue.push(id);
      }
    }

    setDirectoryStats(
      Object.fromEntries(queue.map((id) => [id, { status: "loading" }]))
    );

    async function loadDirectoryContents() {
      const worker = async () => {
        while (queue.length > 0 && !controller.signal.aborted) {
          const id = queue.shift();
          try {
            const response = await fetch(`${BASE_URL}/directory/${id}`, {
              credentials: "include",
              signal: controller.signal,
            });
            if (!response.ok) {
              throw new Error(`Directory request failed (${response.status})`);
            }

            const data = await response.json();
            if (!Array.isArray(data.directories) || !Array.isArray(data.files)) {
              throw new Error("Directory response is missing its contents");
            }

            contentsById.set(id, data);
            for (const child of data.directories) {
              if (child.id == null) continue;
              const childId = String(child.id);
              if (!queuedIds.has(childId)) {
                queuedIds.add(childId);
                queue.push(childId);
              }
            }
          } catch {
            if (controller.signal.aborted) return;
            failedIds.add(id);
          }
        }
      };

      const workerCount = Math.min(4, queue.length);
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
      if (controller.signal.aborted) return;

      const statsById = new Map();
      const calculateStats = (id, visiting = new Set()) => {
        if (visiting.has(id) || failedIds.has(id)) return null;
        if (statsById.has(id)) return statsById.get(id);

        const data = contentsById.get(id);
        if (!data) return null;

        const nextVisiting = new Set(visiting);
        nextVisiting.add(id);
        let sizeBytes = 0;
        let itemCount = data.files.length;

        for (const file of data.files) {
          const size = Number(file.size);
          if (!Number.isFinite(size) || size < 0) {
            sizeBytes = null;
            break;
          }
          sizeBytes += size;
        }

        for (const child of data.directories) {
          itemCount += 1;
          if (child.id == null) {
            itemCount = null;
            sizeBytes = null;
            continue;
          }

          const childStats = calculateStats(String(child.id), nextVisiting);
          if (!childStats) {
            itemCount = null;
            sizeBytes = null;
            continue;
          }

          if (itemCount !== null && childStats.itemCount !== null) {
            itemCount += childStats.itemCount;
          } else {
            itemCount = null;
          }
          if (sizeBytes !== null && childStats.sizeBytes !== null) {
            sizeBytes += childStats.sizeBytes;
          } else {
            sizeBytes = null;
          }
        }

        const stats = { sizeBytes, itemCount };
        statsById.set(id, stats);
        return stats;
      };

      const nextStats = {};
      for (const directory of directoriesList) {
        if (directory.id == null) continue;
        const id = String(directory.id);
        const stats = calculateStats(id);
        nextStats[id] = stats
          ? { status: "ready", ...stats }
          : { status: "unavailable" };
      }
      setDirectoryStats(nextStats);
    }

    loadDirectoryContents();
    return () => controller.abort();
  }, [BASE_URL, directoriesList]);

  /**
   * Decide file icon - Safely handle item object or string
   */
  function getFileIcon(item) {
    const filename = typeof item === "string" ? item : item?.name || "";
    const isDir = typeof item === "object" ? item?.isDirectory : false;

    if (isDir) {
      return <Folder className="w-5 h-5" style={{ color: "var(--cv-primary)" }} />;
    }

    if (!filename || typeof filename !== 'string') {
      return <FileIcon className="w-5 h-5" style={{ color: "var(--cv-primary)" }} />;
    }

    const ext = filename.split(".").pop().toLowerCase();
    switch (ext) {
      case "pdf":
        return <FileText className="w-5 h-5" style={{ color: '#DC2626' }} />;
      case "png":
      case "jpg":
      case "jpeg":
      case "gif":
      case "webp":
        return <ImageIcon className="w-5 h-5" style={{ color: '#9333EA' }} />;
      case "mp4":
      case "mov":
      case "avi":
      case "webm":
        return <Video className="w-5 h-5" style={{ color: '#DC2626' }} />;
      case "zip":
      case "rar":
      case "tar":
      case "gz":
        return <Archive className="w-5 h-5" style={{ color: '#F97316' }} />;
      case "js":
      case "jsx":
      case "ts":
      case "tsx":
      case "html":
      case "css":
      case "py":
      case "java":
      case "json":
        return <FileCode className="w-5 h-5" style={{ color: '#10B981' }} />;
      default:
        return <FileIcon className="w-5 h-5" style={{ color: '#A3C5D9' }} />;
    }
  }

  /**
   * Click row to open directory or file - Handle both (type, id) or (item)
   */
  function handleRowClick(typeOrItem, idIfType) {
    const type = typeof typeOrItem === "string" ? typeOrItem : (typeOrItem?.isDirectory ? "directory" : "file");
    const id = idIfType || typeOrItem?.id;

    if (!id) return;

    console.log("handleRowClick - status:", user?.subscriptionStatus);
    if (type === "directory") {
      navigate(`/directory/${id}`);
    } else {
    if (["halted", "expired", "paused"].includes(user?.subscriptionStatus?.toLowerCase())) {
      showToast("Your account is restricted. Downloads are disabled.", "warning");
      return;
    }
      
      // Fixed: Fetch the URL via JSON first to ensure auth cookies are sent cross-origin
      fetch(`${BASE_URL}/file/${id}?json=true`, { credentials: "include" })
        .then(res => res.json())
        .then(data => {
          if (data.url) {
            window.open(data.url, "_blank");
          } else if (data.error) {
            showToast(data.error, "error");
            if (data.status === 401) navigate("/login");
          }
        })
        .catch(err => {
          console.error("Error opening file:", err);
          showToast("Failed to open file", "error");
        });
    }
  }

  /**
   * Handle Share
   */
  function handleShare(type, id, name) {
    setShareResourceType(type);
    setShareResourceId(id);
    setShareResourceName(name);
    setShowShareModal(true);
    setActiveContextMenu(null);
  }

  /**
   * Handle Import from Drive
   */
  // Import state
  const [isImporting, setIsImporting] = useState(false);

  /**
   * Handle Import from Drive
   */
  async function handleDriveFileImport(file, token) {
    const tempId = `import-${Date.now()}-${Math.random()}`;
    let initiatedFileId;
    let uploadCompleted = false;
    const importItem = {
      id: tempId,
      name: file.name,
      size: Number(file.sizeBytes || file.size) || 0,
      isUploading: true,
      isImport: true, // Mark as import for potential logical differences
      createdAt: new Date().toISOString(),
    };

    try {
      // Add to upload UI
      setAllUploads((prev) => [importItem, ...prev]);
      setProgressMap((prev) => ({ ...prev, [tempId]: 0 }));
      setUploadStatusMap((prev) => ({ ...prev, [tempId]: "importing" }));
      setUploadErrorMap((prev) => {
        const next = { ...prev };
        delete next[tempId];
        return next;
      });
      setIsUploading(true);

      const metadataUrl = new URL(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`
      );
      metadataUrl.searchParams.set("fields", "id,name,mimeType,size");
      metadataUrl.searchParams.set("supportsAllDrives", "true");

      const metadataResponse = await fetch(metadataUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!metadataResponse.ok) {
        const errorData = await metadataResponse.json().catch(() => null);
        throw new Error(
          errorData?.error?.message ||
            `Google Drive could not read this file (HTTP ${metadataResponse.status}).`
        );
      }

      const metadata = await metadataResponse.json();
      let downloadUrl = new URL(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`
      );
      let importedName = metadata.name || file.name;
      let contentType = metadata.mimeType || file.mimeType || "application/octet-stream";

      if (contentType.startsWith("application/vnd.google-apps.")) {
        const exports = {
          "application/vnd.google-apps.document": {
            mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            extension: ".docx",
          },
          "application/vnd.google-apps.spreadsheet": {
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            extension: ".xlsx",
          },
          "application/vnd.google-apps.presentation": {
            mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            extension: ".pptx",
          },
        };
        const exportFormat = exports[contentType] || {
          mimeType: "application/pdf",
          extension: ".pdf",
        };
        downloadUrl = new URL(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export`
        );
        downloadUrl.searchParams.set("mimeType", exportFormat.mimeType);
        contentType = exportFormat.mimeType;
        if (!importedName.toLowerCase().endsWith(exportFormat.extension)) {
          importedName += exportFormat.extension;
        }
      } else {
        downloadUrl.searchParams.set("alt", "media");
        downloadUrl.searchParams.set("supportsAllDrives", "true");
      }

      setAllUploads((prev) =>
        prev.map((item) =>
          item.id === tempId
            ? { ...item, name: importedName, size: Number(metadata.size) || item.size }
            : item
        )
      );

      const downloadResponse = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!downloadResponse.ok) {
        const errorData = await downloadResponse.json().catch(() => null);
        throw new Error(
          errorData?.error?.message ||
            `Google Drive could not download this file (HTTP ${downloadResponse.status}).`
        );
      }

      const blob = await downloadResponse.blob();
      if (!blob.size) {
        throw new Error("The selected Google Drive file is empty.");
      }

      const driveFile = new File([blob], importedName, { type: contentType });
      setAllUploads((prev) =>
        prev.map((item) =>
          item.id === tempId ? { ...item, name: importedName, size: driveFile.size } : item
        )
      );

      const { fileId, uploadUrl } = await initiateUpload(driveFile, dirId);
      initiatedFileId = fileId;
      setUploadStatusMap((prev) => ({ ...prev, [tempId]: "uploading" }));
      await uploadToS3(uploadUrl, driveFile, fileId, (progress) => {
        setProgressMap((prev) => ({ ...prev, [tempId]: progress }));
      });
      await completeUpload(fileId);
      uploadCompleted = true;

      setProgressMap((prev) => ({ ...prev, [tempId]: 100 }));
      setUploadStatusMap((prev) => ({ ...prev, [tempId]: "success" }));

      // Refresh directory items
      getDirectoryItems();
      if (refreshStorageRef.current) {
        refreshStorageRef.current();
      }

      // Keep the result visible briefly before clearing the completed import.
      setTimeout(() => {
        setAllUploads((prev) => prev.filter((item) => item.id !== tempId));
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        setUploadStatusMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        setUploadErrorMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        if (uploadQueueRef.current.length === 0 && activeUploadsCount.current === 0) {
          setIsUploading(false);
        }
      }, 5000);
      
    } catch (error) {
      console.error("Import from Drive failed:", error);
      if (initiatedFileId && !uploadCompleted) {
        try {
          const cleanupResponse = await fetch(`${BASE_URL}/file/uploads/cancel`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ fileId: initiatedFileId }),
          });
          await handleFetchErrors(cleanupResponse);
        } catch (cleanupError) {
          console.error("Failed to clean up incomplete Drive upload:", cleanupError);
        }
      }
      setErrorMessage("Failed to import file from Google Drive: " + error.message);
      showToast("Failed to import from Drive: " + error.message, "error");
      setUploadStatusMap((prev) => ({ ...prev, [tempId]: "error" }));
      setUploadErrorMap((prev) => ({ ...prev, [tempId]: error.message }));
      setTimeout(() => {
        setAllUploads((prev) => prev.filter((item) => item.id !== tempId));
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        setUploadStatusMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        setUploadErrorMap((prev) => {
          const next = { ...prev };
          delete next[tempId];
          return next;
        });
        if (uploadQueueRef.current.length === 0 && activeUploadsCount.current === 0) {
          setIsUploading(false);
        }
      }, 5000);
    }
  }

  /**
   * S3 DIRECT UPLOAD - Step 1: Initiate upload
   */
  async function initiateUpload(file, parentDirId) {
    try {
      const response = await fetch(`${BASE_URL}/file/uploads/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type || "application/octet-stream",
          parentDirId: parentDirId || undefined,
        }),
      });

      if (response.status === 401) {
        navigate("/login");
        throw new Error("Unauthorized");
      }

      await handleFetchErrors(response);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Failed to initiate upload:", error);
      throw error;
    }
  }

  /**
   * S3 DIRECT UPLOAD - Step 2: Upload to S3
   */
  async function uploadToS3(uploadUrl, file, fileId, onProgress) {
    const xhr = new XMLHttpRequest();

    setUploadXhrMap((prev) => ({ ...prev, [fileId]: xhr }));

    try {
      return new Promise((resolve, reject) => {
        xhr.upload.addEventListener("progress", (evt) => {
          if (evt.lengthComputable) {
            const progress = (evt.loaded / evt.total) * 100;
            onProgress(progress);
          }
        });

        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`S3 upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener("error", () => {
          reject(new Error("S3 upload failed due to network error"));
        });

        xhr.addEventListener("abort", () => {
          reject(new Error("Upload cancelled"));
        });

        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader(
          "Content-Type",
          file.type || "application/octet-stream"
        );
        xhr.send(file);
      });
    } catch (error) {
      throw error;
    } finally {
      setUploadXhrMap((prev) => {
        const copy = { ...prev };
        delete copy[fileId];
        return copy;
      });
    }
  }

  /**
   * S3 DIRECT UPLOAD - Step 3: Complete upload
   */
  async function completeUpload(fileId) {
    try {
      const response = await fetch(`${BASE_URL}/file/uploads/complete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          fileId: fileId,
        }),
      });

      if (response.status === 401) {
        navigate("/login");
        throw new Error("Unauthorized");
      }

      await handleFetchErrors(response);
      return await response.json();
    } catch (error) {
      console.error("Failed to complete upload:", error);
      throw error;
    }
  }

  /**
   * Select multiple files
   */
  /**
   * Core function to process files (from select or drop)
   */
  const handleFiles = (files) => {
    if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
      showToast("Restricted access: Cannot upload files.", "warning");
      return;
    }
    
    const selectedFiles = Array.from(files);
    if (selectedFiles.length === 0) return;

    console.log("Processing files:", selectedFiles);

    const newItems = selectedFiles.map((file) => {
      const tempId = `temp-${Date.now()}-${Math.random()}`;
      return {
        file,
        name: file.name,
        size: file.size,
        id: tempId,
        isUploading: true,
        createdAt: new Date().toISOString(),
      };
    });

    setFilesList((prev) => [...newItems, ...prev]);
    setAllUploads((prev) => [...newItems, ...prev]);

    newItems.forEach((item) => {
      setProgressMap((prev) => ({ ...prev, [item.id]: 0 }));
      setUploadStatusMap((prev) => ({ ...prev, [item.id]: "queued" }));
      setUploadErrorMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    });

    setUploadQueue((prev) => [...prev, ...newItems]);
    uploadQueueRef.current = [...uploadQueueRef.current, ...newItems];

    if (!isUploading) {
      setIsUploading(true);
      processUploadQueue();
    }
  };

  /**
   * Select multiple files via button
   */
  function handleFileSelect(e) {
    handleFiles(e.target.files);
    e.target.value = "";
  }

  /**
   * Drag and Drop handlers
   */
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);

    // Detect if an image is being dragged
    if (e.dataTransfer.items) {
      const items = Array.from(e.dataTransfer.items);
      const isImage = items.some(item => item.type.startsWith("image/"));
      setDraggedType(isImage ? "image" : "file");
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set to false if we are actually leaving the container, not entering a child
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  /**
   * Process upload queue with S3 direct upload
   */
  /**
   * Process upload queue with S3 direct upload (Asynchronous/Parallel)
   */
  async function processUploadQueue() {
    const MAX_CONCURRENT = 5;

    // Check if we're done
    if (uploadQueueRef.current.length === 0 && activeUploadsCount.current === 0) {
      setIsUploading(false);
      setUploadQueue([]);
      // Keep terminal upload results visible briefly before clearing the batch.
      setTimeout(() => {
        setAllUploads([]);
        setProgressMap({});
        setUploadStatusMap({});
        setUploadErrorMap({});
        getDirectoryItems();
        if (refreshStorageRef.current) {
          refreshStorageRef.current();
        }
      }, 5000);
      return;
    }

    // Start more uploads if we have space and items
    while (uploadQueueRef.current.length > 0 && activeUploadsCount.current < MAX_CONCURRENT) {
      const currentItem = uploadQueueRef.current[0];
      uploadQueueRef.current = uploadQueueRef.current.slice(1);
      setUploadQueue((prev) => prev.slice(1));
      
      const tempId = currentItem.id;
      activeUploadsCount.current++;
      setUploadStatusMap((prev) => ({ ...prev, [tempId]: "uploading" }));

      // Use an IIFE or separate async call to handle each upload independently
      (async (item, id) => {
        try {
          console.log(`Initiating upload for: ${item.name}`);
          const { fileId, uploadUrl } = await initiateUpload(item.file, dirId);

          setFilesList((prev) =>
            prev.map((f) => (f.id === id ? { ...f, realFileId: fileId } : f))
          );
          setAllUploads((prev) =>
            prev.map((file) => file.id === id ? { ...file, realFileId: fileId } : file)
          );

          console.log(`Uploading to S3: ${item.name}`);
          await uploadToS3(uploadUrl, item.file, fileId, (progress) => {
            setProgressMap((prev) => ({ ...prev, [id]: progress }));
          });

          console.log(`Completing upload: ${item.name}`);
          await completeUpload(fileId);
          console.log(`Successfully uploaded: ${item.name}`);
          setProgressMap((prev) => ({ ...prev, [id]: 100 }));
          setUploadStatusMap((prev) => ({ ...prev, [id]: "success" }));
        } catch (error) {
            if (cancelledUploadsRef.current.has(id)) {
              cancelledUploadsRef.current.delete(id);
              return;
            }
            console.error(`Upload failed for ${item.name}:`, error);
          setFilesList((prev) =>
            prev.filter((f) => f.id !== id && f.realFileId !== item.realFileId)
          );
          setUploadStatusMap((prev) => ({ ...prev, [id]: "error" }));
          setUploadErrorMap((prev) => ({ ...prev, [id]: error.message }));
          setErrorMessage(`Upload failed for ${item.name}: ${error.message}`);
          showToast(`Upload failed: ${error.message}`, "error");
        } finally {
          cancelledUploadsRef.current.delete(id);
          activeUploadsCount.current--;
          // After one completes, trigger the queue process again to fill the slot
          processUploadQueue();
        }
      })(currentItem, tempId);
    }
  }

  /**
   * Cancel an in-progress upload
   */
  async function handleCancelUpload(fileId) {
    const fileItem = filesList.find(
      (f) => f.id === fileId || f.realFileId === fileId
    );
    const realId =
      fileItem?.realFileId ||
      (fileId.toString().startsWith("temp-") ? null : fileId);

    try {
      const xhr = uploadXhrMap[fileId] || (realId ? uploadXhrMap[realId] : null);
      if (fileItem?.id) cancelledUploadsRef.current.add(fileItem.id);
      if (xhr) xhr.abort();

      if (realId) {
        console.log(`Notifying server to cancel upload for fileId: ${realId}`);
        fetch(`${BASE_URL}/file/uploads/cancel`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({ fileId: realId }),
        }).catch((err) =>
          console.error("Failed to notify server of cancellation:", err)
        );
      }
    } catch (error) {
      console.error("Error in cancel logic:", error);
    }

    uploadQueueRef.current = uploadQueueRef.current.filter(
      (item) => item.id !== fileId && item.realFileId !== fileId
    );

    setUploadQueue((prev) =>
      prev.filter((item) => item.id !== fileId && item.realFileId !== fileId)
    );

    setFilesList((prev) =>
      prev.filter((f) => f.id !== fileId && f.realFileId !== fileId)
    );

    setAllUploads((prev) =>
      prev.filter((item) => item.id !== fileId && item.realFileId !== fileId)
    );

    setProgressMap((prev) => {
      const next = { ...prev };
      delete next[fileId];
      if (fileItem?.id) delete next[fileItem.id];
      return next;
    });

    setUploadStatusMap((prev) => {
      const next = { ...prev };
      delete next[fileId];
      if (fileItem?.id) delete next[fileItem.id];
      return next;
    });

    setUploadErrorMap((prev) => {
      const next = { ...prev };
      delete next[fileId];
      if (fileItem?.id) delete next[fileItem.id];
      return next;
    });

    setUploadXhrMap((prev) => {
      const copy = { ...prev };
      delete copy[fileId];
      if (realId) delete copy[realId];
      return copy;
    });

    console.log(`Upload cancelled for fileId: ${fileId}`);
  }

  /**
   * Delete a file/directory
   */
  /**
   * Delete a file/directory
   */
  function handleDeleteFile(item) {
    setActiveContextMenu(null);
    if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
        showToast("Restricted access: Cannot delete files.", "warning");
        return;
    }

    setDeleteTarget({ ...item, isDirectory: false });
  }

  function handleDeleteDirectory(item) {
    setActiveContextMenu(null);
    if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
        showToast("Restricted access: Cannot delete folders.", "warning");
        return;
    }

    setDeleteTarget({ ...item, isDirectory: true });
  }

  async function confirmDelete() {
    const item = deleteTarget;
    if (!item) return;

    setDeleteTarget(null);
    setActiveContextMenu(null);
    setErrorMessage("");
    const itemType = item.isDirectory ? "folder" : "file";
    showToast(`Deleting ${itemType}…`, "loading");

    try {
      const response = await fetch(
        `${item.isDirectory ? `${BASE_URL}/directory` : `${BASE_URL}/file`}/${item.id}`,
        {
        method: "DELETE",
        credentials: "include",
        }
      );
      await handleFetchErrors(response);
      const didRefresh = await getDirectoryItems();
      if (refreshStorageRef.current) {
        refreshStorageRef.current();
      }
      showToast(
        didRefresh
          ? `${itemType === "folder" ? "Folder" : "File"} deleted successfully.`
          : `${itemType === "folder" ? "Folder" : "File"} deleted, but the list couldn’t be refreshed.`,
        didRefresh ? "success" : "warning"
      );
    } catch (error) {
      setErrorMessage(error.message);
      showToast(`Couldn’t delete ${itemType}: ${error.message}`, "error");
    }
  }

  /**
   * Create a directory
   */
  async function handleCreateDirectory(e) {
    e.preventDefault();
    if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
      showToast("Restricted access: Cannot create directories.", "warning");
      return;
    }
    setErrorMessage("");
    try {
      const response = await fetch(`${BASE_URL}/directory/${dirId || ""}`, {
        method: "POST",
        headers: {
          dirname: newDirname,
        },
        credentials: "include",
      });
      await handleFetchErrors(response);
      setNewDirname("New Folder");
      setShowCreateDirModal(false);
      const didRefresh = await getDirectoryItems();
      showToast(
        didRefresh
          ? "Folder created successfully."
          : "Folder created, but the list couldn’t be refreshed.",
        didRefresh ? "success" : "warning"
      );
    } catch (error) {
      setErrorMessage(error.message);
      showToast(error.message, "error");
    }
  }

  /**
   * Rename
   */
  function openRenameModal(type, id, currentName, version) {
    setActiveContextMenu(null);
    setRenameType(type);
    setRenameId(id);
    setRenameValue(currentName);
    setOriginalRenameValue(currentName);
    setRenameVersion(version);
    setExtensionError("");
    setShowRenameModal(true);
  }

  async function handleRenameSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setIsRenaming(true);
    try {
      const url =
        renameType === "file"
          ? `${BASE_URL}/file/${renameId}`
          : `${BASE_URL}/directory/${renameId}`;
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          renameType === "file"
            ? { newFilename: renameValue, version: renameVersion }
            : { newDirName: renameValue }
        ),
        credentials: "include",
      });

      if (response.status === 409) {
          showToast("Conflict: File modified by someone else. Refreshing...", "error");
          await getDirectoryItems();
          setShowRenameModal(false);
          return;
      }

      await handleFetchErrors(response);

      const itemType = renameType === "file" ? "File" : "Folder";
      setShowRenameModal(false);
      setRenameValue("");
      setRenameType(null);
      setRenameId(null);
      setRenameVersion(undefined);
      const didRefresh = await getDirectoryItems();
      showToast(
        didRefresh
          ? `${itemType} renamed successfully.`
          : `${itemType} renamed, but the list couldn’t be refreshed.`,
        didRefresh ? "success" : "warning"
      );
    } catch (error) {
      setErrorMessage(error.message);
      showToast(error.message, "error");
    } finally {
      setIsRenaming(false);
    }
  }

  // Validate file extension when renaming files
  useEffect(() => {
    if (!showRenameModal || renameType !== "file" || !originalRenameValue || !renameValue) {
      setExtensionError("");
      return;
    }

    const originalExt = originalRenameValue.includes('.') ? originalRenameValue.split('.').pop().toLowerCase() : '';
    const newExt = renameValue.includes('.') ? renameValue.split('.').pop().toLowerCase() : '';

    if (originalExt && !newExt) {
      setExtensionError("File extension is required. Please keep the original extension.");
    } else if (originalExt && newExt && originalExt !== newExt) {
      setExtensionError(`Extension cannot be changed. Please keep '.${originalExt}' extension.`);
    } else {
      setExtensionError("");
    }
  }, [renameValue, originalRenameValue, renameType, showRenameModal]);

  /**
   * Context Menu
   */
  function handleContextMenu(e, id) {
    e.stopPropagation();
    e.preventDefault();
    const clickX = e.clientX;
    const clickY = e.clientY;

    if (activeContextMenu === id) {
      setActiveContextMenu(null);
    } else {
      setActiveContextMenu(id);
      setContextMenuPos({ x: clickX, y: clickY });
    }
  }

  useEffect(() => {
    function handleDocumentClick() {
      setActiveContextMenu(null);
    }
    document.addEventListener("click", handleDocumentClick);
    return () => document.removeEventListener("click", handleDocumentClick);
  }, []);

  // Combine, filter, and sort items
  const combinedItems = (() => {
    // Combine directories and files
    let items = [
      ...directoriesList.map((d) => ({ ...d, isDirectory: true })),
      ...filesList.map((f) => ({ ...f, isDirectory: false })),
    ];

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      items = items.filter((item) => {
        const name = item?.name || "";
        return typeof name === 'string' && name.toLowerCase().includes(query);
      });
    }

    // Sort items
    items.sort((a, b) => {
      // Always show directories first
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;

      // Then sort by selected criteria
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "date":
          return new Date(b.updatedAt) - new Date(a.updatedAt);
        case "size": {
          const aSize = a.isDirectory
            ? directoryStats[a.id]?.sizeBytes
            : a.size;
          const bSize = b.isDirectory
            ? directoryStats[b.id]?.sizeBytes
            : b.size;
          return (bSize || 0) - (aSize || 0);
        }
        default:
          return 0;
      }
    });

    return items;
  })();

  return (
    <div className="drive-page min-h-screen pt-16">


      {/* Removed isImporting overlay to use unified UploadToast UI */}

      <DirectoryHeader
        directoryName={directoryName}
        path={path}
        disabled={
          errorMessage ===
          "Directory not found or you do not have access to it!"
        }
        onStorageUpdate={(refreshFn) => {
          refreshStorageRef.current = refreshFn;
        }}
        userName={user?.name || "Guest User"}
        userEmail={user?.email || "guest@example.com"}
        userPicture={user?.picture || ""}
        userRole={user?.role || "User"}
        subscriptionId={user?.subscriptionId}
        subscriptionStatus={user?.subscriptionStatus || "active"}
      />

      {/* SUBSCRIPTION ALERTS */}
      {/* 1. PAUSED */}
      {user?.subscriptionStatus?.toLowerCase() === "paused" && (
        <div className="drive-status-alert drive-status-paused mx-6 mt-6 p-6 rounded-2xl shadow-medium animate-fadeIn">
           <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
             <div className="drive-status-icon p-4 rounded-2xl">
               <AlertTriangle className="w-6 h-6" />
             </div>
             <div>
               <h2 className="text-xl font-semibold">Account Paused</h2>
               <p className="text-sm mt-2">
                 Administrator has paused your account. Access is restricted.
               </p>
             </div>
           </div>
        </div>
      )}

      {/* 2. PENDING (Grace Period) */}
      {user?.subscriptionStatus?.toLowerCase() === "pending" && (
        <div className="drive-status-alert drive-status-pending mx-6 mt-6 p-6 bg-yellow-50 border-2 border-yellow-400 rounded-xl shadow-md">
           <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
             <div className="drive-status-icon p-4 rounded-2xl">
                <Info className="w-6 h-6" />
             </div>
             <div className="flex-1">
               <h2 className="text-xl font-semibold">Payment Failed</h2>
               <p className="text-sm mt-2">
                 We couldn&apos;t process your renewal. You are in a grace period, but please update your payment method to avoid suspension.
               </p>
               <button 
                  onClick={() => navigate("/subscription")}
                  className="drive-status-action mt-3 px-4 py-2 bg-yellow-600 text-white rounded-lg font-bold hover:bg-yellow-700"
               >
                 Retry Payment
               </button>
             </div>
           </div>
        </div>
      )}

      {/* 3. HALTED / EXPIRED (Hard Block) */}
      {["halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) && (
        <div className="drive-status-alert drive-status-halted mx-6 mt-6 p-6 bg-red-50 border-2 border-red-400 rounded-xl shadow-md">
           <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
             <div className="drive-status-icon p-4 rounded-2xl">
                <X className="w-6 h-6" />
             </div>
             <div className="flex-1">
               <h2 className="text-xl font-semibold">Access Halted</h2>
               <p className="text-sm mt-2">
                 Your subscription has expired or payment failed repeatedly. Downloads are blocked.
               </p>
               <button 
                  onClick={() => navigate("/subscription")}
                  className="drive-status-action mt-3 px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700"
               >
                 Fix Subscription
               </button>
             </div>
           </div>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        id="file-upload"
        type="file"
        style={{ display: "none" }}
        multiple
        onChange={handleFileSelect}
      />

      {/* Upload Section with 3 Buttons */}
      <div className="drive-content-shell max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-8 pb-5 sm:pb-8">
        <div 
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`drive-upload-panel bg-white rounded-2xl p-4 sm:p-8 text-center shadow-soft transition-all duration-500 relative overflow-hidden min-h-[220px] flex flex-col items-center justify-center ${
            isDragging 
              ? "marching-ants-border shadow-glow scale-[1.01]" 
              : "border-2 border-dashed border-[#A7DDE9] hover:shadow-medium"
          }`}
        >
          {/* Holographic Portal Overlay */}
          {isDragging && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-primary/5 backdrop-blur-[4px] pointer-events-none animate-fadeIn">
              <div className="flex flex-col items-center gap-4 animate-scaleIn">
                <div className="relative">
                  <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full animate-pulse" />
                  <div className="relative bg-white p-6 rounded-3xl shadow-2xl border-2 border-primary flex items-center justify-center group-dragging">
                    {draggedType === "image" ? (
                      <ImageIcon className="w-12 h-12 text-primary animate-pulse" />
                    ) : (
                      <FileText className="w-12 h-12 text-primary animate-pulse" />
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <h3 className="text-xl font-bold text-primary">Release to Upload</h3>
                  <p className="text-sm font-medium text-primary/70">
                    {draggedType === "image" ? "Dropping your images..." : "Dropping your files..."}
                  </p>
                </div>
              </div>
            </div>
          )}
          
          <div className={`transition-all duration-300 ${isDragging ? "opacity-0 scale-95 blur-sm" : "opacity-100 scale-100"}`}>
          <div className="mb-4 sm:mb-6">
            <div className="drive-upload-icon w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 rounded-2xl flex items-center justify-center">
              <Upload className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <h2 className="text-base sm:text-xl font-bold mb-1">
              Upload Files or Create Directory
            </h2>
            <p className="text-xs sm:text-sm">
              Drag and drop files here, or click to select files
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-3 md:gap-4">
            {/* Upload Files Button */}
            {/* Upload Button */}
            <div className="relative group/btn w-full sm:w-auto">
              <button
                onClick={() => {
                  if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
                    showToast("Restricted: Uploads disabled.", "warning");
                    return;
                  }
                  fileInputRef.current.click();
                }}
                disabled={errorMessage === "Directory not found or you do not have access to it!" || isRenaming}
                className={`drive-primary-action w-full sm:w-auto flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-3.5 text-white rounded-xl transition-all duration-300 font-bold text-xs sm:text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                  ["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())
                  ? "bg-slate-300 cursor-not-allowed"
                  : ""
                }`}
              >
                <Upload className="w-4 h-4" />
                Upload Files {["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) && "⚠️"}
              </button>
              {["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) && (
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded-lg opacity-0 group-hover/btn:opacity-100 transition-opacity whitespace-nowrap pointer-events-none flex items-center gap-1 shadow-xl z-50">
                  <AlertTriangle className="text-amber-400 w-3 h-3" />
                  Access Restricted ⚠️
                </div>
              )}
            </div>

            {/* Create Directory Button */}
            <div className="relative group/btn w-full sm:w-auto">
              <button
                onClick={() => {
                  if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
                    showToast("Restricted: Directory creation disabled.", "warning");
                    return;
                  }
                  setShowCreateDirModal(true);
                }}
                disabled={errorMessage === "Directory not found or you do not have access to it!" || isRenaming}
                className={`drive-create-action w-full sm:w-auto flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-3.5 text-white rounded-xl transition-all duration-300 font-bold text-xs sm:text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                  ["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())
                  ? "bg-slate-300 cursor-not-allowed"
                  : ""
                }`}
              >
                <FolderPlus className="w-4 h-4" />
                Create Directory {["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) && "⚠️"}
              </button>
              {["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) && (
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded-lg opacity-0 group-hover/btn:opacity-100 transition-opacity whitespace-nowrap pointer-events-none flex items-center gap-1 shadow-xl z-50">
                  <AlertTriangle className="text-amber-400 w-3 h-3" />
                  Access Restricted ⚠️
                </div>
              )}
            </div>

            {/* Import from Drive Button */}
            <div className="relative group/btn w-full sm:w-auto">
              <div
                className="w-full"
                onClick={() => {
                  if (["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase())) {
                    showToast("Restricted: Import disabled.", "warning");
                  }
                }}
              >
                <ImportFromDrive
                  onFilesSelected={handleDriveFileImport}
                  disabled={["paused", "halted", "expired"].includes(user?.subscriptionStatus?.toLowerCase()) || isRenaming}
                  className={`drive-import-action w-full flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-3.5 text-text-main border-2 border-border rounded-xl shadow-sm transition-all duration-300 font-bold text-xs sm:text-sm ${
                    user?.subscriptionStatus?.toLowerCase() === "paused" || isRenaming
                      ? "bg-slate-100 cursor-not-allowed opacity-50 grayscale pointer-events-none"
                      : "bg-white hover:bg-secondary hover:border-primary/30 hover:shadow-lg hover:-translate-y-0.5"
                  }`}
                />
              </div>
              {user?.subscriptionStatus?.toLowerCase() === "paused" && (
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded-lg opacity-0 group-hover/btn:opacity-100 transition-opacity whitespace-nowrap pointer-events-none flex items-center gap-1 shadow-xl z-50">
                  <AlertTriangle className="text-amber-400 w-3 h-3" />
                  Paused: Imports Disabled ⚠️
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

        {/* Search, View Toggle, and Filter Controls */}
        <div className="drive-toolbar mt-4 sm:mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
          {/* Search Bar */}
          <div className="flex-1 relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="w-5 h-5 text-primary/50" />
            </div>
            <input
              type="text"
              placeholder="Search files and folders..."
              aria-label="Search files and folders"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 bg-card border-2 border-border rounded-xl transition-all duration-300 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 text-text-main placeholder:text-muted"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted hover:text-text-main transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* View Toggle Button */}
          <button
            onClick={() => setViewMode(viewMode === "list" ? "grid" : "list")}
            className="flex items-center justify-center gap-2 px-5 py-3.5 bg-card border-2 border-border rounded-xl font-bold text-sm transition-all duration-300 hover:border-primary/30 hover:bg-secondary text-text-main shadow-sm hover:shadow-md"
          >
            {viewMode === "list" ? (
              <>
                <Grid className="w-5 h-5 text-primary" />
                Grid View
              </>
            ) : (
              <>
                <List className="w-5 h-5 text-primary" />
                List View
              </>
            )}
          </button>

          {/* Sort Filter Dropdown */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort files and folders"
              className="px-5 py-3.5 bg-card border-2 border-border rounded-xl font-bold text-sm transition-all duration-300 hover:border-primary/30 hover:bg-secondary text-text-main appearance-none pr-12 cursor-pointer shadow-sm hover:shadow-md outline-none focus:border-primary"
            >
              <option value="name">Sort by Name</option>
              <option value="date">Sort by Date</option>
              <option value="size">Sort by Size</option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
              <ChevronDown className="w-5 h-5 text-muted" />
            </div>
          </div>
        </div>

        {/* Breadcrumb Navigation */}
        <nav className="drive-breadcrumb mt-4 flex items-center text-sm text-gray-600" aria-label="Breadcrumb">
          {/* Home Icon */}
          <button
            onClick={() => navigate("/")}
            aria-label="Go to My Drive"
            className="hover:text-black transition-colors"
          >
            <Home className="w-4 h-4" />
          </button>

          {/* Path Segments */}
          {path && path.length > 0 ? (
            path.map((dir, index) => (
              <span key={dir._id} className="flex items-center">
                <span className="mx-2 text-gray-400">›</span>
                <button
                  onClick={() => navigate(`/directory/${dir._id}`)}
                  className="hover:text-black transition-colors"
                >
                  {index === 0 ? "My Drive" : dir.name}
                </button>
              </span>
            ))
          ) : null}

          {/* Current Directory */}
          {directoryName && (
            <>
              <span className="mx-2 text-gray-400">›</span>
              <span className="text-gray-900 font-medium">
                {directoryName}
              </span>
            </>
          )}

          {/* Show "My Drive" when at root */}
          {!directoryName && (!path || path.length === 0) && (
            <>
              <span className="mx-2 text-gray-400">›</span>
              <span className="text-gray-900 font-medium">My Drive</span>
            </>
          )}
        </nav>
      </div>

      {showCreateDirModal && (
        <CreateDirectoryModal
          newDirname={newDirname}
          setNewDirname={setNewDirname}
          onClose={() => setShowCreateDirModal(false)}
          onCreateDirectory={handleCreateDirectory}
        />
      )}

      {showRenameModal && (
        <RenameModal
          renameType={renameType}
          renameValue={renameValue}
          setRenameValue={setRenameValue}
          onClose={() => setShowRenameModal(false)}
          onRenameSubmit={handleRenameSubmit}
          extensionError={extensionError}
          isProcessing={isRenaming}
        />
      )}

      {showShareModal && (
        <ShareModal
          resourceType={shareResourceType}
          resourceId={shareResourceId}
          resourceName={shareResourceName}
          onClose={() => {
            setShowShareModal(false);
            setShareResourceType(null);
            setShareResourceId(null);
            setShareResourceName("");
          }}
        />
      )}

      {detailsItem && (
        <DetailsPopup
          item={detailsItem}
          onClose={closeDetailsPopup}
          BASE_URL={BASE_URL}
          handleShare={handleShare}
          openDetailsPopup={openDetailsPopup} 
          subscriptionStatus={user?.subscriptionStatus}
          showToast={showToast}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmationModal
          item={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      <div className="drive-items-shell max-w-7xl mx-auto px-3 sm:px-6 pb-5 sm:pb-8">
        {isLoading ? (
          // ── Skeleton Loader ──────────────────────────────────────────
          viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 mt-5 sm:mt-8">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-gray-200 overflow-hidden animate-pulse">
                  <div className="p-4">
                    <div className="w-12 h-12 rounded-xl bg-gray-100 mb-3" />
                    <div className="h-3.5 bg-gray-100 rounded-full mb-2 w-3/4" />
                    <div className="h-2.5 bg-gray-100 rounded-full mb-4 w-1/3" />
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <div className="h-2 bg-gray-100 rounded-full w-1/4" />
                        <div className="h-2 bg-gray-100 rounded-full w-1/3" />
                      </div>
                      <div className="flex justify-between">
                        <div className="h-2 bg-gray-100 rounded-full w-1/4" />
                        <div className="h-2 bg-gray-100 rounded-full w-2/5" />
                      </div>
                    </div>
                  </div>
                  <div className="flex border-t border-gray-100">
                    <div className="flex-1 py-3 bg-gray-50" />
                    <div className="w-px bg-gray-100" />
                    <div className="flex-1 py-3 bg-gray-50" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 mt-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 bg-white border border-gray-200 rounded-xl animate-pulse">
                  <div className="w-9 h-9 rounded-lg bg-gray-100 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="h-3 bg-gray-100 rounded-full mb-1.5 w-2/5" />
                    <div className="h-2 bg-gray-100 rounded-full w-3/5" />
                  </div>
                  <div className="w-5 h-5 rounded bg-gray-100 flex-shrink-0" />
                </div>
              ))}
            </div>
          )
        ) : combinedItems.length === 0 ? (
          errorMessage ===
          "Directory not found or you do not have access to it!" ? (
            <p className="drive-empty-state text-center text-gray-500 py-12">
              Directory not found or you do not have access to it!
            </p>
          ) : (
            <p className="drive-empty-state text-center text-gray-500 py-12">
              This folder is empty. Upload files or create a folder to see some
              data.
            </p>
          )
        ) : viewMode === "grid" ? (
          // Grid View — clean card matching reference design
          <div className="drive-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 mt-5 sm:mt-8">
            {combinedItems.map((item) => {
              const gridExt = !item.isDirectory && item.name?.includes('.')
                ? item.name.split('.').pop().toUpperCase()
                : null;
              return (
                <div
                  key={item.id}
                  className="drive-grid-card relative bg-white rounded-2xl border border-gray-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden group flex flex-col"
                  onClick={() =>
                    !(activeContextMenu || isUploading) && handleRowClick(item)
                  }
                  onContextMenu={(e) => handleContextMenu(e, item.id)}
                >
                  <div className="p-4 flex-1">
                    {/* File icon */}
                    <div className="drive-grid-icon w-12 h-12 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center mb-3">
                      {getFileIcon(item)}
                    </div>

                    {/* Filename */}
                    <h3
                      className="font-bold text-gray-900 text-sm leading-snug mb-2 line-clamp-2"
                      title={item.name}
                    >
                      {item.name}
                    </h3>

                    {/* Extension / Folder badge */}
                    {gridExt ? (
                      <span className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase rounded-md bg-gray-100 text-gray-500 mb-3 tracking-wide">
                        {gridExt}
                      </span>
                    ) : item.isDirectory ? (
                      <span className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase rounded-md bg-blue-50 text-blue-500 mb-3 tracking-wide">
                        Folder
                      </span>
                    ) : null}

                    {/* Size & Modified rows */}
                    <div className="drive-grid-meta space-y-1.5 mt-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-gray-400">Size</span>
                        <span className="text-gray-600 font-medium">
                          {item.isDirectory
                            ? directoryStats[item.id]?.status === "loading"
                              ? "Calculating…"
                              : directoryStats[item.id]?.sizeBytes != null
                                ? formatSize(directoryStats[item.id].sizeBytes)
                                : "Unavailable"
                            : formatSize(item.size)}
                        </span>
                      </div>
                      {item.isDirectory && (
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-gray-400">Items</span>
                          <span className="text-gray-600 font-medium">
                            {directoryStats[item.id]?.status === "loading"
                              ? "Calculating…"
                              : directoryStats[item.id]?.itemCount != null
                                ? `${directoryStats[item.id].itemCount} ${directoryStats[item.id].itemCount === 1 ? "item" : "items"}`
                                : "Unavailable"}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-gray-400">Modified</span>
                        <span className="text-gray-600 font-medium">
                          {new Date(item.updatedAt || item.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer action buttons */}
                  <div className="drive-grid-actions flex border-t border-gray-200">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetailsPopup(item);
                      }}
                      className="flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-all border-r border-gray-200"
                    >
                      <Info className="w-3.5 h-3.5" />
                      Details
                    </button>
                    {!item.isDirectory ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const statusStr = String(user?.subscriptionStatus || '').toLowerCase().trim();
                          if (['halted', 'expired', 'paused'].includes(statusStr)) {
                            showToast('Access Restricted: Your subscription is currently paused.', 'warning');
                            return;
                          }
                          window.location.href = `${BASE_URL}/file/${item.id}?action=download`;
                        }}
                        className="flex-1 py-2.5 text-xs font-medium flex items-center justify-center gap-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    ) : (
                      <div className="flex-1" />
                    )}
                  </div>

                  {/* 3-dot menu button (top-right) */}
                  <button
                    aria-label={`More options for ${item.name}`}
                    className="drive-grid-menu absolute top-3 right-3 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all active:scale-95 opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isRenaming) handleContextMenu(e, item.id);
                    }}
                    disabled={isRenaming}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {/* Context menu (rendered via portal) */}
                  {activeContextMenu === item.id && (
                    <ContextMenu
                      item={item}
                      contextMenuPos={contextMenuPos}
                      isUploadingItem={item.id.toString().startsWith('temp-')}
                      handleCancelUpload={handleCancelUpload}
                      handleDeleteFile={handleDeleteFile}
                      handleDeleteDirectory={handleDeleteDirectory}
                      openRenameModal={openRenameModal}
                      handleShare={handleShare}
                      openDetailsPopup={openDetailsPopup}
                      BASE_URL={BASE_URL}
                      subscriptionStatus={user?.subscriptionStatus}
                      showToast={showToast}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          // List View
          <DirectoryList
            items={combinedItems}
            directoryStats={directoryStats}
            handleRowClick={handleRowClick}
            activeContextMenu={activeContextMenu}
            subscriptionStatus={user?.subscriptionStatus}
            contextMenuPos={contextMenuPos}
            handleContextMenu={handleContextMenu}
            getFileIcon={getFileIcon}
            isUploading={isUploading}
            progressMap={progressMap}
            handleCancelUpload={handleCancelUpload}
            handleDeleteFile={handleDeleteFile}
            handleDeleteDirectory={handleDeleteDirectory}
            openRenameModal={openRenameModal}
            openDetailsPopup={openDetailsPopup}
            handleShare={handleShare}
            BASE_URL={BASE_URL}
            showToast={showToast}
          />
        )}
      </div>

      <DriveToast toast={toast} onDismiss={dismissToast} />

      {/* Upload Progress Toast */}
      <UploadToast
        uploadQueue={allUploads}
        progressMap={progressMap}
        statusMap={uploadStatusMap}
        errorMap={uploadErrorMap}
        isUploading={isUploading}
        onCancel={handleCancelUpload}
      />
    </div>
  );
}

export default DirectoryView;
