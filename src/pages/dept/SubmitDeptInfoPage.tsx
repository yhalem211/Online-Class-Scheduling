import React, { useCallback, useEffect, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { Batch, Department, Section } from '../../types.ts';

interface SubmitDeptInfoPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function SubmitDeptInfoPage({ currentPath, navigate }: SubmitDeptInfoPageProps) {
  const [department, setDepartment] = useState<Department | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [sectionsByBatch, setSectionsByBatch] = useState<Record<number, Section[]>>({});

  const [editingBatchId, setEditingBatchId] = useState<number | null>(null);
  const [batchName, setBatchName] = useState('');
  const [numSections, setNumSections] = useState('1');

  const [editingSectionsBatchId, setEditingSectionsBatchId] = useState<number | null>(null);
  const [sectionNamesInput, setSectionNamesInput] = useState<string[]>([]);

  const [confirmDeleteBatchId, setConfirmDeleteBatchId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadInfo = useCallback(async () => {
    try {
      const res = await apiRequest<{
        department: Department;
        batches: Batch[];
        sectionsByBatch: Record<number, Section[]>;
      }>('/api/dept/info');
      setDepartment(res.department);
      setBatches(res.batches);
      setSectionsByBatch(res.sectionsByBatch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load department info.');
    }
  }, []);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingBatchId) {
        const res = await apiRequest<{ message: string }>(`/api/dept/batches/${editingBatchId}`, {
          method: 'PUT',
          body: JSON.stringify({
            batch_name: batchName,
            num_sections: Number(numSections),
          }),
        });
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/dept/batches', {
          method: 'POST',
          body: JSON.stringify({
            batch_name: batchName,
            num_sections: Number(numSections),
          }),
        });
        setMessage(res.message);
      }
      setEditingBatchId(null);
      setBatchName('');
      setNumSections('1');
      await loadInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save batch.');
    }
  };

  const handleDeleteBatch = async (id: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/dept/batches/${id}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteBatchId(null);
      await loadInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete batch.');
      setConfirmDeleteBatchId(null);
    }
  };

  const startEditSections = (batch: Batch) => {
    const existing = sectionsByBatch[batch.id] || [];
    setEditingSectionsBatchId(batch.id);
    setSectionNamesInput(
      existing.length > 0 ? existing.map((s) => s.section_name) : ['Section A']
    );
  };

  const handleSectionsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSectionsBatchId) return;
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/dept/batches/${editingSectionsBatchId}/sections`,
        {
          method: 'PUT',
          body: JSON.stringify({ section_names: sectionNamesInput }),
        }
      );
      setMessage(res.message);
      setEditingSectionsBatchId(null);
      setSectionNamesInput([]);
      await loadInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update sections.');
    }
  };

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="Submit Department Information"
      subtitle={department ? `Department: ${department.dept_name}` : undefined}
    >
      <div className="space-y-6">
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

        <div className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleBatchSubmit}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
          >
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" />
              {editingBatchId ? 'Edit Batch' : 'Add Batch'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Batch Name
              </label>
              <input
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                required
                placeholder="e.g. 2nd year"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Number of Sections
              </label>
              <input
                type="number"
                min={1}
                max={26}
                value={numSections}
                onChange={(e) => setNumSections(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingBatchId ? 'Update Batch' : 'Add Batch & Sections'}
              </button>
              {editingBatchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBatchId(null);
                    setBatchName('');
                    setNumSections('1');
                  }}
                  className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600" />
              Department Batches & Sections
            </h2>
            {batches.length === 0 ? (
              <p className="text-slate-500 text-sm">No batches created for this department yet.</p>
            ) : (
              <div className="space-y-4">
                {batches.map((batch) => {
                  const batchSections = sectionsByBatch[batch.id] || [];
                  return (
                    <div
                      key={batch.id}
                      className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-slate-800">{batch.batch_name}</h3>
                          <p className="text-xs text-slate-500">
                            {batchSections.length} section(s)
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEditSections(batch)}
                            className="px-3 py-1.5 rounded bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Edit Sections
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBatchId(batch.id);
                              setBatchName(batch.batch_name);
                              setNumSections(String(batch.num_sections));
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit Batch
                          </button>
                          {confirmDeleteBatchId === batch.id ? (
                            <span className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteBatch(batch.id)}
                                className="px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBatchId(null)}
                                className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBatchId(batch.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {batchSections.map((sec) => (
                          <span
                            key={sec.id}
                            className="px-3 py-1 rounded bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                          >
                            {sec.section_name}
                          </span>
                        ))}
                      </div>

                      {editingSectionsBatchId === batch.id && (
                        <form
                          onSubmit={handleSectionsSubmit}
                          className="bg-white p-4 rounded-lg border border-indigo-200 space-y-3"
                        >
                          <p className="text-xs font-semibold text-slate-700">
                            Customize Section Names for {batch.batch_name}
                          </p>
                          <div className="grid sm:grid-cols-3 gap-2">
                            {sectionNamesInput.map((val, idx) => (
                              <input
                                key={idx}
                                type="text"
                                value={val}
                                onChange={(e) => {
                                  const next = [...sectionNamesInput];
                                  next[idx] = e.target.value;
                                  setSectionNamesInput(next);
                                }}
                                placeholder={`Section ${idx + 1}`}
                                className="px-3 py-1.5 rounded border border-slate-300 text-sm"
                              />
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSectionNamesInput((prev) => [
                                  ...prev,
                                  `Section ${String.fromCharCode(65 + prev.length)}`,
                                ])
                              }
                              className="px-3 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              + Add Slot
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Save Sections
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSectionsBatchId(null)}
                              className="px-3 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
