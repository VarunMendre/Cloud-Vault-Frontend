import { useEffect, useState } from "react";

import { Alert, AlertDescription } from "./lightswind/alert";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_DRIVE_CLIENT_ID;
const API_KEY = import.meta.env.VITE_GOOGLE_DRIVE_API_KEY;
const GOOGLE_DRIVE_PROJECT_NUMBER = "552073635965";
const SCOPE = "https://www.googleapis.com/auth/drive.file";

export default function ImportFromDrive({ onFilesSelected, className, disabled }) {
  const [pickerApiLoaded, setPickerApiLoaded] = useState(false);
  const [gisLoaded, setGisLoaded] = useState(false);
  
  const [tokenClient, setTokenClient] = useState(null);
  const [error, setError] = useState(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    let gapiScript;
    let gisPoll;
    let gisTimeout;
    let gisScript;

    const loadGapi = () => {
      if (window.gapi) {
        window.gapi.load("picker", () => {
          console.log("Picker API loaded from window.gapi");
          setPickerApiLoaded(true);
        });
        return;
      }

      gapiScript = document.createElement("script");
      gapiScript.src = "https://apis.google.com/js/api.js";
      gapiScript.async = true;
      gapiScript.defer = true;
      gapiScript.onload = () => {
        window.gapi.load("picker", () => {
          console.log("Picker API loaded successfully");
          setPickerApiLoaded(true);
        });
      };
      gapiScript.onerror = () => {
        console.error("Failed to load GAPI script");
        setError("Failed to load Google Picker library. Please check your internet connection.");
      };
      document.body.appendChild(gapiScript);
    };

    const loadGis = () => {
      if (window.google?.accounts?.oauth2) {
        setGisLoaded(true);
        return;
      }

      if (!document.getElementById("google-identity-services-script")) {
        gisScript = document.createElement("script");
        gisScript.id = "google-identity-services-script";
        gisScript.src = "https://accounts.google.com/gsi/client";
        gisScript.async = true;
        gisScript.defer = true;
        gisScript.onerror = () => {
          if (gisPoll) window.clearInterval(gisPoll);
          if (gisTimeout) window.clearTimeout(gisTimeout);
          setError("Failed to load Google Authentication library.");
        };
        document.body.appendChild(gisScript);
      }

      gisPoll = window.setInterval(() => {
        if (window.google?.accounts?.oauth2) {
          window.clearInterval(gisPoll);
          window.clearTimeout(gisTimeout);
          setGisLoaded(true);
        }
      }, 100);

      gisTimeout = window.setTimeout(() => {
        if (!window.google?.accounts?.oauth2) {
          window.clearInterval(gisPoll);
          setError("Failed to load Google Authentication library.");
        }
      }, 10000);
    };

    loadGapi();
    loadGis();

    return () => {
      if (gisPoll) {
        window.clearInterval(gisPoll);
      }
      if (gisTimeout) {
        window.clearTimeout(gisTimeout);
      }
    };
  }, []);

  useEffect(() => {
    if (gisLoaded) {
      try {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: (tokenResponse) => {
            setIsAuthenticating(false);
            
            if (tokenResponse.error) {
              console.error("OAuth Error:", tokenResponse);
              const errorMsg = tokenResponse.error === 'access_denied' 
                ? 'Access denied. Please grant permission to access Google Drive.'
                : tokenResponse.error === 'popup_closed_by_user'
                ? 'Authentication cancelled. Please try again.'
                : `Authentication failed: ${tokenResponse.error}`;
              setError(errorMsg);
              return;
            }
            
            if (tokenResponse && tokenResponse.access_token) {
              setError(null);
              createPicker(tokenResponse.access_token);
            } else {
              console.error("No access token in response");
              setError("Failed to obtain access token. Please try again.");
            }
          },
          error_callback: (error) => {
            console.error("OAuth Error Callback:", error);
            setIsAuthenticating(false);
            setError("Authentication failed. Please check your Google Cloud Console configuration.");
          },
        });
        setTokenClient(client);
        console.log("Token client initialized successfully");
      } catch (error) {
        console.error("Failed to initialize token client:", error);
        setError("Failed to initialize Google authentication. Please refresh the page.");
      }
    }
  }, [gisLoaded]);

  const handleAuth = () => {
    if (!CLIENT_ID || !API_KEY) {
      console.error("Missing Google API credentials");
      setError("Google API credentials not configured. Please check your environment variables.");
      return;
    }
    
    if (tokenClient) {
      try {
        console.log("Requesting access token...");
        setError(null);
        setIsAuthenticating(true);
        tokenClient.requestAccessToken({ prompt: 'consent' });
      } catch (error) {
        console.error("Failed to request access token:", error);
        setIsAuthenticating(false);
        setError("Failed to start authentication. Please try again.");
      }
    } else {
      console.error("Google Identity Services not loaded yet");
      setError("Google services are still loading. Please wait a moment and try again.");
    }
  };

  const createPicker = (token) => {
    // If picker API is not loaded, try to load it one last time before failing
    if (!pickerApiLoaded && window.gapi) {
      console.log("Picker not loaded yet, attempting late load...");
      window.gapi.load("picker", {
        callback: () => {
          setPickerApiLoaded(true);
          createPickerInstance(token);
        },
        onerror: () => {
          setError("Google Picker failed to load. Please try again.");
        },
        timeout: 5000,
        ontimeout: () => {
          setError("Google Picker load timed out. Please check your connection.");
        }
      });
      return;
    }

    if (pickerApiLoaded && token) {
      createPickerInstance(token);
    } else {
      console.error("Picker API not loaded or token missing", { pickerApiLoaded, hasToken: !!token });
      setError("Google Picker is not ready. Please wait a few seconds and try again.");
    }
  };

  const createPickerInstance = (token) => {
    try {
      console.log("Creating Google Picker...");
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);

      const picker = new window.google.picker.PickerBuilder()
        .addView(view)
        .enableFeature(window.google.picker.Feature.MULTISELECT_ENABLED)
        .setAppId(GOOGLE_DRIVE_PROJECT_NUMBER)
        .setOAuthToken(token)
        .setDeveloperKey(API_KEY)
        .setOrigin(window.location.protocol + "//" + window.location.host)
        .setCallback((data) => pickerCallback(data, token))
        .build();
      
      console.log("Google Picker created successfully");
      picker.setVisible(true);
    } catch (error) {
      console.error("Failed to create picker:", error);
      setError("Failed to open file picker. Please check your API key configuration.");
    }
  };

  const pickerCallback = async (data, token) => {
    console.log("Picker callback:", data.action);
    
    if (data.action === window.google.picker.Action.PICKED) {
      console.log(`Selected ${data.docs.length} files`);
      setError(null);
      if (onFilesSelected) {
        // Handle multiple files sequentially or as needed by the parent
        for (const file of data.docs) {
          onFilesSelected(file, token);
        }
      }
    } else if (data.action === window.google.picker.Action.CANCEL) {
      console.log("User cancelled file selection");
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleAuth}
        disabled={isAuthenticating || disabled}
        className={
          className ||
          "group inline-flex items-center justify-center gap-2 " +
          "h-[42px] px-5 " +
          "text-[14px] leading-none font-medium text-[#3c4043] font-roboto " +
          "bg-white border border-[#dadce0] rounded-lg " +
          "shadow-[0_1px_2px_rgba(0,0,0,0.08)] " +
          "hover:bg-[#f8f9fa] hover:shadow-[0_2px_6px_rgba(0,0,0,0.12)] " +
          "active:scale-[0.99] " +
          "focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/30 " +
          "transition-all duration-150 ease-in-out " +
          "disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none"
        }
        aria-label="Import files from Google Drive"
      >
        {isAuthenticating ? (
          <>
            <div className="w-5 h-5 border-2 border-[#1a73e8] border-t-transparent rounded-full animate-spin" />
            <span className="relative -top-[1px]">Connecting...</span>
          </>
        ) : (
          <>
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/1/12/Google_Drive_icon_%282020%29.svg"
              alt="Google Drive"
              className="w-[18px] h-[18px] flex-shrink-0"
            />


            <span className="relative -top-[1px]">
              Import from Drive
            </span>
          </>
        )}
      </button>



      {error && (
        <div className="fixed top-24 right-6 z-[100] max-w-sm w-full md:w-[380px]">
          <Alert variant="destructive" withIcon duration={5000} dismissible onDismiss={() => setError(null)} className="bg-white/95 backdrop-blur-md shadow-2xl border-red-100">
            <AlertDescription className="text-sm font-medium">
              {error}
            </AlertDescription>
          </Alert>
        </div>
      )}
    </div>
  );
}
