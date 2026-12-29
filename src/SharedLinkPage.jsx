import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { 
  Download, 
  AlertTriangle, 
  Eye,
  ShieldCheck,
  Lock,
  User,
  FileText,
  Clock
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_BASE_URL;

function SharedLinkPage() {
  const { token } = useParams();
  const [fileData, setFileData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSharedFile = async () => {
      try {
        const response = await fetch(`${BASE_URL}/share/link/${token}`);
        if (!response.ok) {
           const data = await response.json();
           throw new Error(data.error || "Failed to load shared file");
        }
        const data = await response.json();
        setFileData(data);
      } catch (err) {
        console.error("Error fetching shared file:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchSharedFile();
    }
  }, [token]);

  const isImage = fileData?.fileType?.startsWith("image/") || fileData?.mimeType?.startsWith("image/");
  const isVideo = fileData?.fileType?.startsWith("video/") || fileData?.mimeType?.startsWith("video/");

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-4 border-gray-200 border-t-[#66B2D6] rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-gray-400 uppercase tracking-widest animate-pulse">Syncing Gateway...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-[2.5rem] border border-gray-200 shadow-2xl p-10 max-w-md w-full text-center">
            <div className="w-20 h-20 bg-red-50 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-inner border border-red-100">
                <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Node Unavailable</h2>
            <p className="text-sm font-medium text-gray-400 mb-8 leading-relaxed">{error}</p>
            <div className="text-[10px] font-black text-gray-300 uppercase tracking-[0.2em] pt-8 border-t border-gray-100">404 - ACCESS DENIED</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto space-y-8 animate-fadeIn">
        
        {/* Gateway Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-4">
            <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-2xl border border-gray-200 shadow-sm flex items-center justify-center rotate-3">
                    <Lock className="w-6 h-6 text-[#66B2D6]" />
                </div>
                <div>
                   <h2 className="text-xs font-black text-[#66B2D6] uppercase tracking-[0.3em] mb-1">Encrypted Gateway</h2>
                   <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400">
                      <Clock className="w-3 h-3" />
                      SYSTEM STATUS: ACTIVE
                   </div>
                </div>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-gray-200 shadow-sm">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-tight">Node Type:</p>
                <p className="text-[11px] font-black text-gray-900 uppercase tracking-wider">View only</p>
            </div>
        </div>

        <div className="bg-white rounded-[2.5rem] border border-gray-200 shadow-sm overflow-hidden group">
          {/* File Info Section */}
          <div className="p-8 sm:p-12">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-8 mb-10">
                  <div className="space-y-4 max-w-2xl">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-black bg-gray-50 text-gray-600 uppercase tracking-widest border border-gray-200">
                            <Eye className="w-3 h-3" />
                            Secure Viewer
                        </span>
                        <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">SIZE: {fileData?.size ? (fileData.size / 1024 / 1024).toFixed(2) + ' MB' : 'UNK'}</span>
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight break-all leading-tight">
                        {fileData?.name}
                    </h1>
                    <div className="flex items-center gap-3 p-3 bg-gray-50/50 rounded-2xl border border-gray-100 w-fit">
                        <div className="w-8 h-8 bg-white rounded-xl flex items-center justify-center border border-gray-100">
                            <User className="w-4 h-4 text-gray-300" />
                        </div>
                        <p className="text-xs font-bold text-gray-400">
                            Shared by <span className="text-gray-900">{fileData?.owner?.name || "System Base"}</span>
                        </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                      {fileData?.downloadUrl && (
                          <a
                              href={fileData.downloadUrl}
                              download
                              className="flex items-center justify-center gap-2 px-8 py-3.5 bg-[#66B2D6] text-white rounded-2xl font-bold transition-all shadow-lg shadow-[#66B2D6]/20 hover:bg-[#5aa0c1] hover:scale-[1.02] active:scale-[0.98] text-sm"
                          >
                              <Download className="w-4 h-4" />
                              Download
                          </a>
                      )}
                  </div>
              </div>

              {/* Preview Container */}
              <div className="relative rounded-[2rem] overflow-hidden bg-gray-50 border border-gray-100 flex justify-center items-center min-h-[450px] group/preview">
                <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] [background-position:center] opacity-40"></div>
                {isImage ? (
                  <div className="relative p-8 w-full h-full flex items-center justify-center">
                    <img
                      src={fileData.downloadUrl || fileData.previewUrl} 
                      alt={fileData.name}
                      className="max-w-full max-h-[60vh] rounded-2xl shadow-2xl object-contain transition-transform duration-500 group-hover/preview:scale-[1.02]"
                    />
                  </div>
                ) : isVideo ? (
                  <div className="w-full max-w-3xl p-4">
                    <video controls className="w-full rounded-2xl shadow-2xl border border-gray-200">
                      <source src={fileData.downloadUrl} type={fileData.fileType || fileData.mimeType} />
                      Node visualization not supported.
                    </video>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center p-12 relative animate-fadeIn">
                    <div className="w-32 h-32 bg-white rounded-[2.5rem] flex items-center justify-center mb-8 shadow-xl border border-gray-100 rotate-6 group-hover/preview:rotate-0 transition-transform duration-500">
                      <FileText className="w-16 h-16 text-gray-200" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Visual Egress Locked</h3>
                    <p className="text-sm font-medium text-gray-400 max-w-xs leading-relaxed">
                        This file format requires local rendering. Use the download trigger to access raw data packets.
                    </p>
                  </div>
                )}
              </div>
          </div>
          
          {/* Footer Metadata */}
          <div className="px-8 py-5 bg-gray-50/50 border-t border-gray-100 flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
             <div className="flex items-center gap-2 text-[10px] font-black text-gray-300 uppercase tracking-widest">
                <ShieldCheck className="w-3.5 h-3.5 text-green-500" /> End-to-End Encrypted
             </div>
             <div className="flex items-center gap-2 text-[10px] font-black text-gray-300 uppercase tracking-widest">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-500" /> SHA-256 Verified
             </div>
             <div className="flex items-center gap-2 text-[10px] font-black text-gray-300 uppercase tracking-widest">
                <ShieldCheck className="w-3.5 h-3.5 text-[#66B2D6]" /> Secure Protocol v2.4
             </div>
          </div>
        </div>

        {/* Brand Footer */}
        <div className="text-center pt-8">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Secured by CloudVault</p>
            <div className="flex items-center justify-center gap-6">
                <button className="text-[10px] font-black text-gray-300 hover:text-gray-900 uppercase tracking-widest transition-colors">Privacy Infrastructure</button>
                <div className="w-1 h-1 bg-gray-200 rounded-full"></div>
                <button className="text-[10px] font-black text-gray-300 hover:text-gray-900 uppercase tracking-widest transition-colors">Compliance Protocols</button>
            </div>
        </div>
      </div>

    </div>
  );
}

export default SharedLinkPage;
