import React, { useState } from 'react';
import {
  Building2,
  Box,
  Compass,
  Layers,
  Columns3,
  Grid2x2,
  Armchair,
  Trees,
  Droplets,
  Zap,
  Wind,
  AlertTriangle,
  Calculator,
  FileSpreadsheet,
  Play,
  Sparkles,
  ChevronRight,
  ChevronDown,
  FolderOpen,
  Copy,
  Save,
  History,
  LogIn,
  LogOut,
  Trash2,
  Cloud,
  HardDrive,
} from 'lucide-react';
import {
  BIM_MODULES,
  type BimProject,
  type Discipline,
  type ModuleId,
} from '../bim/types';

export interface AuthUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface LeftSidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  project: BimProject;
  savedProjects: BimProject[];
  selectedId: string | null;
  onSelectElement: (bimId: string) => void;
  visibleDisciplines: Record<Discipline, boolean>;
  onToggleDiscipline: (d: Discipline) => void;
  onSaveProject: () => void;
  onDuplicateProject: () => void;
  onLoadProject: (p: BimProject) => void;
  onDeleteProject: (projectId: string) => void;
  authUser: AuthUserSummary | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  1: Building2,
  2: Box,
  3: Compass,
  4: Layers,
  5: Columns3,
  6: Grid2x2,
  7: Armchair,
  8: Trees,
  9: Droplets,
  10: Zap,
  11: Wind,
  12: AlertTriangle,
  13: Calculator,
  14: FileSpreadsheet,
  15: Play,
  16: Sparkles,
};

const DISCIPLINES: Discipline[] = [
  'Architectural',
  'Foundation',
  'Structural',
  'Reinforcement',
  'Interior',
  'Exterior',
  'Plumbing',
  'Electrical',
  'HVAC',
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeModule,
  onSelectModule,
  project,
  savedProjects,
  selectedId,
  onSelectElement,
  visibleDisciplines,
  onToggleDiscipline,
  onSaveProject,
  onDuplicateProject,
  onLoadProject,
  onDeleteProject,
  authUser,
  authLoading,
  onSignIn,
  onSignOut,
}) => {
  const [tab, setTab] = useState<'modules' | 'tree' | 'projects'>('modules');
  const [expandedDisc, setExpandedDisc] = useState<Record<string, boolean>>({
    Architectural: true,
    Structural: true,
  });

  const toggleGroup = (d: string) => {
    setExpandedDisc((prev) => ({ ...prev, [d]: !prev[d] }));
  };

  return (
    <aside
      aria-label="BIM Modules and Hierarchy"
      className="w-64 lg:w-72 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 select-none"
    >
      {/* Segmented Switcher */}
      <div className="p-2 border-b border-slate-200 bg-slate-50">
        <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-0.5 rounded-md">
          {(
            [
              ['modules', '16 Modules'],
              ['tree', 'Model Tree'],
              ['projects', 'Projects'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {tab === 'modules' && (
          <nav aria-label="16 BIM Modules" className="p-2 space-y-0.5">
            {BIM_MODULES.map((mod) => {
              const Icon = MODULE_ICONS[mod.id];
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left text-xs rounded-md transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span className="truncate">{mod.title}</span>
                </button>
              );
            })}
          </nav>
        )}

        {tab === 'tree' && (
          <div className="p-2 space-y-1">
            <div className="px-2 py-1 text-[11px] font-medium text-slate-500 flex items-center justify-between">
              <span>{project.elements.length} BIM Objects</span>
              <span>Visibility</span>
            </div>
            {DISCIPLINES.map((disc) => {
              const items = project.elements.filter((e) => e.discipline === disc);
              const isOpen = !!expandedDisc[disc];
              const isVis = visibleDisciplines[disc];
              return (
                <div key={disc} className="border border-slate-200 rounded-md overflow-hidden">
                  <div className="flex items-center justify-between bg-slate-50 px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup(disc)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 flex-1 text-left"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span className="truncate">{disc}</span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        ({items.length})
                      </span>
                    </button>
                    <input
                      type="checkbox"
                      aria-label={`Toggle ${disc} visibility`}
                      checked={isVis}
                      onChange={() => onToggleDiscipline(disc)}
                      className="w-3.5 h-3.5 accent-blue-600 cursor-pointer"
                    />
                  </div>
                  {isOpen && (
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 bg-white">
                      {items.map((el) => (
                        <button
                          key={el.bimId}
                          type="button"
                          onClick={() => onSelectElement(el.bimId)}
                          className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            selectedId === el.bimId
                              ? 'bg-blue-50 text-blue-700 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{el.name}</span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {el.bimId}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'projects' && (
          <div className="p-3 space-y-4">
            {/* Account & Cloud Sync Card */}
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
              {authUser ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {authUser.photoURL ? (
                      <img
                        src={authUser.photoURL}
                        alt={authUser.displayName ?? 'User'}
                        className="w-7 h-7 rounded-full border border-slate-200 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {(authUser.displayName ?? authUser.email ?? 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {authUser.displayName ?? authUser.email ?? 'Signed-In User'}
                      </div>
                      <div className="text-[10px] text-emerald-700 flex items-center gap-1 font-medium">
                        <Cloud className="w-3 h-3 shrink-0" />
                        <span>Cloud Sync Active</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-slate-200 bg-white text-slate-700 rounded hover:bg-slate-100 shrink-0"
                  >
                    <LogOut className="w-3 h-3" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                      Local Guest Storage
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Sign in with Google to save and load your own BIM projects in the cloud.
                  </p>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onSignIn}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded hover:bg-slate-800 disabled:opacity-50"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {authLoading ? 'Signing in...' : 'Sign in with Google'}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">Active Project Actions</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSaveProject}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save v{project.version}
                </button>
                <button
                  type="button"
                  onClick={onDuplicateProject}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded hover:bg-slate-200"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                  {authUser ? 'My Cloud Projects' : 'Saved Projects'} ({savedProjects.length})
                </span>
              </div>
              {savedProjects.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  {authUser
                    ? 'No cloud projects saved yet. Click Save to store this model to your account.'
                    : 'No saved projects yet. Click Save to persist this BIM model.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {savedProjects.map((sp) => (
                    <div
                      key={sp.id}
                      className={`flex items-stretch rounded border text-xs transition-colors ${
                        sp.id === project.id
                          ? 'border-blue-400 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onLoadProject(sp)}
                        className="flex-1 min-w-0 text-left p-2"
                      >
                        <div className="font-semibold text-slate-900 truncate">
                          {sp.spec.projectName}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="truncate">{sp.spec.buildingType}</span>
                          <span>·</span>
                          <span>v{sp.version}</span>
                          <span>·</span>
                          <span>{sp.elements.length} objs</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete project ${sp.spec.projectName}`}
                        title="Delete saved project"
                        onClick={() => onDeleteProject(sp.id)}
                        className="px-2 flex items-center justify-center text-slate-400 hover:text-red-600 border-l border-slate-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-500" />
                Version History
              </div>
              <div className="space-y-1">
                {project.history
                  .slice()
                  .reverse()
                  .map((h) => (
                    <div
                      key={h.version}
                      className="text-[11px] text-slate-600 py-1 border-b border-slate-100 last:border-0"
                    >
                      <div className="flex items-center justify-between font-medium text-slate-800">
                        <span>v{h.version}</span>
                        <span className="font-mono text-slate-400">{h.elementCount} objs</span>
                      </div>
                      <div className="truncate text-slate-500">{h.note}</div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
