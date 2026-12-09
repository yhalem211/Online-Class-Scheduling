import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, FolderOpen, Search, Trash2, Upload } from 'lucide-react';
import { apiRequest, getAuthToken } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { StoredFileMeta } from '../../types.ts';

interface FileStoragePageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

const FILE_CATEGORIES = [
  'General',
  'Schedule Document',
  'Syllabus',
  'Shop / Inventory',
  'Reports',
] as const;

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileStoragePage({ currentPath, navigate }: FileStoragePageProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [files, setFiles] = useState<StoredFileMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<string>('General');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ files: StoredFileMeta[] }>('/api/files');
      setFiles(res.files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stored files.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setMessage('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File exceeds the 5 MB maximum upload size.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () => reject(new Error('Failed to read the selected file.'));
      reader.readAsDataURL(file);
    });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');

    if (!selectedFile) {
      setError('Please select a file to upload.');
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setError('File exceeds the 5 MB maximum upload size.');
      return;
    }

    setUploading(true);
    try {
      const content_base64 = await readFileAsBase64(selectedFile);
      const res = await apiRequest<{ message: string; file: StoredFileMeta }>('/api/files', {
        method: 'POST',
        body: JSON.stringify({
          file_name: selectedFile.name,
          category,
          mime_type: selectedFile.type || 'application/octet-stream',
          size_bytes: selectedFile.size,
          content_base64,
          description: description.trim(),
        }),
      });
      setMessage(res.message);
      setSelectedFile(null);
      setDescription('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (file: StoredFileMeta) => {
    setError('');
    setDownloadingId(file.id);
    try {
      const headers = new Headers();
      const token = getAuthToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const response = await fetch(`/api/files/${file.id}/download`, {
        headers,
        credentials: 'include',
      });
      if (!response.ok) {
        const errText = await response.text();
        let errMessage = 'Failed to download file.';
        try {
          const parsed = JSON.parse(errText) as { error?: string };
          if (parsed.error) errMessage = parsed.error;
        } catch {
          if (errText) errMessage = errText;
        }
        throw new Error(errMessage);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = file.file_name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (fileId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/files/${fileId}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteId(null);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete file.');
      setConfirmDeleteId(null);
    }
  };

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((f) => {
      const matchesCat = filterCategory === 'ALL' || f.category === filterCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        f.file_name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.owner_name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [files, searchQuery, filterCategory]);

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="File Storage"
      subtitle={`Signed in as ${user?.full_name || 'User'} · Manage and download stored files`}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-indigo-600" />
              Personal &amp; Department File Repository
            </h2>
            <p className="text-sm text-slate-500">
              Upload, organize, download, and manage documents, schedules, and shop records (up to 5 MB per file).
            </p>
          </div>
          <div className="text-sm font-semibold text-slate-600 bg-white px-4 py-2 rounded-lg border border-slate-200 shadow-xs">
            Total Files: <span className="text-indigo-600">{files.length}</span>
          </div>
        </div>

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg text-sm font-medium">
            {error}
          </div>
        )}

        <form
          onSubmit={handleUpload}
          className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4"
        >
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Upload className="w-4 h-4 text-emerald-600" />
            Upload New File
          </h3>

          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Select File (Max 5 MB)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 border border-slate-300 rounded-lg p-1.5 cursor-pointer"
              />
              {selectedFile && (
                <p className="mt-1 text-xs text-slate-500">
                  Selected: <span className="font-medium text-slate-700">{selectedFile.name}</span> (
                  {formatFileSize(selectedFile.size)})
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800"
              >
                {FILE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Semester 1 inventory or class notes"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-800"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
        </form>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-800">Stored Files</h3>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files..."
                  className="pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 w-56"
                />
              </div>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-800"
              >
                <option value="ALL">All Categories</option>
                {FILE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-500 text-sm">Loading stored files...</div>
          ) : filteredFiles.length === 0 ? (
            <div className="py-10 text-center text-slate-500 text-sm border border-dashed border-slate-200 rounded-lg">
              {files.length === 0
                ? 'No files uploaded yet. Use the form above to store your first file.'
                : 'No stored files match your search or category filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="px-4 py-3 text-left">File</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Size</th>
                    <th className="px-4 py-3 text-left">Owner</th>
                    <th className="px-4 py-3 text-left">Uploaded</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((file) => (
                    <tr key={file.id} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <FileText className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                          <div>
                            <div className="font-semibold text-slate-800 break-all">
                              {file.file_name}
                            </div>
                            {file.description && (
                              <div className="text-xs text-slate-500 mt-0.5">
                                {file.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold whitespace-nowrap">
                          {file.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatFileSize(file.size_bytes)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{file.owner_name}</td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {file.created_at}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          disabled={downloadingId === file.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-3 h-3" />
                          {downloadingId === file.id ? 'Downloading...' : 'Download'}
                        </button>
                        {confirmDeleteId === file.id ? (
                          <span className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(file.id)}
                              className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(file.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
