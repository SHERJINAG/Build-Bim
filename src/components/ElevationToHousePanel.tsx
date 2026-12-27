import React, { useRef, useState } from 'react';
import {
  ImagePlus,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Upload,
  Building2,
} from 'lucide-react';
import {
  buildHouseSpecFromElevationAnalysis,
  type ElevationAnalysisResult,
} from '../bim/elevationToHouse';
import type { ProjectSpec, UnitSystem } from '../bim/types';

interface ElevationToHousePanelProps {
  baseSpec: ProjectSpec;
  unitSystem: UnitSystem;
  onBuildHouse: (nextSpec: ProjectSpec, note: string) => void;
}

async function encodeAndResizeElevationImage(
  file: File
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Uploaded file is not a valid image.'));
    el.src = rawDataUrl;
  });

  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(64, Math.round(img.width * scale));
  const targetH = Math.max(64, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const comma = rawDataUrl.indexOf(',');
    return {
      dataUrl: rawDataUrl,
      base64: comma >= 0 ? rawDataUrl.slice(comma + 1) : rawDataUrl,
      mimeType: file.type || 'image/jpeg',
    };
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const outUrl = canvas.toDataURL(outMime, 0.88);
  const commaIdx = outUrl.indexOf(',');
  return {
    dataUrl: outUrl,
    base64: commaIdx >= 0 ? outUrl.slice(commaIdx + 1) : outUrl,
    mimeType: outMime,
  };
}

export const ElevationToHousePanel: React.FC<ElevationToHousePanelProps> = ({
  baseSpec,
  onBuildHouse,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ElevationAnalysisResult | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    setAnalysis(null);
    const valid = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(
      file.type.toLowerCase()
    );
    if (!valid) {
      setError('Please upload a PNG, JPG, or WEBP building elevation image.');
      return;
    }
    try {
      const encoded = await encodeAndResizeElevationImage(file);
      setPreviewUrl(encoded.dataUrl);
      setImageBase64(encoded.base64);
      setMimeType(encoded.mimeType);
      setFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleAnalyze = async () => {
    if (!imageBase64) {
      setError('Upload a building elevation image first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/elevation-to-house', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Elevation analysis failed.');
        return;
      }
      if (!data?.analysis) {
        setError('Server returned an empty elevation analysis.');
        return;
      }
      setAnalysis(data.analysis as ElevationAnalysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error analyzing elevation image.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBuildModel = () => {
    if (!analysis) return;
    const nextSpec = buildHouseSpecFromElevationAnalysis(analysis, baseSpec);
    onBuildHouse(
      nextSpec,
      `Elevation Image -> 3D House: ${nextSpec.projectName} (${nextSpec.floorsCount}F)`
    );
  };

  return (
    <div className="space-y-4" data-testid="elevation-to-house-panel">
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <ImagePlus className="w-4 h-4 text-blue-600" />
            Upload Elevation Image -&gt; Generate Full 3D House, Floor Plan &amp; BOQ
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5">
            Upload any front or 3D house elevation photo or render. BuildBIM AI reads the floors, roof shape, facade fins/arches, balconies, and paint palette to reconstruct a full structural + MEP 3D model, 2D floor plans, Sand/Cents, EB meter, electric water motor, and BOQ.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Upload + Prompt Notes */}
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            data-testid="elevation-dropzone"
            className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-white'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              data-testid="elevation-file-input"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
              }}
            />
            {previewUrl ? (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt="Uploaded house elevation preview"
                  className="max-h-56 mx-auto rounded-md object-contain border border-slate-200 shadow-sm bg-white"
                />
                <div className="text-[11px] text-slate-600 flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-medium truncate max-w-[260px]">{fileName}</span>
                  <span className="text-blue-600 underline">(Click to replace)</span>
                </div>
              </div>
            ) : (
              <div className="py-8 space-y-2">
                <Upload className="w-8 h-8 mx-auto text-slate-400" />
                <div className="text-xs font-semibold text-slate-700">
                  Drop elevation photo / render here, or click to browse
                </div>
                <div className="text-[11px] text-slate-500">
                  Supports PNG, JPG, WEBP · Front, corner, or 3D perspective elevations
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="elevation-notes" className="block text-[11px] font-semibold text-slate-700">
              Plot / Room Preferences (Optional)
            </label>
            <input
              id="elevation-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 30x50 ft South-India plot, 3 bedrooms, car parking + sloped porch"
              className="w-full px-2.5 py-2 border border-slate-300 rounded text-xs bg-white text-slate-900"
            />
          </div>

          {error && (
            <div
              data-testid="elevation-error-banner"
              className="flex items-start gap-2 p-2.5 rounded-md border border-red-200 bg-red-50 text-red-800 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!imageBase64 || analyzing}
            data-testid="analyze-elevation-btn"
            onClick={() => void handleAnalyze()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Elevation Geometry &amp; Materials...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Analyze Elevation &amp; Prepare 3D House
              </>
            )}
          </button>
        </div>

        {/* Right: Extracted Architectural Blueprint & Confirm Controls */}
        <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50 flex flex-col justify-between space-y-3">
          {analysis ? (
            <>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Elevation Decoded Ready for 3D BIM
                    </div>
                    <input
                      type="text"
                      value={analysis.architecturalTitle}
                      onChange={(e) =>
                        setAnalysis({ ...analysis, architecturalTitle: e.target.value })
                      }
                      className="mt-0.5 w-full font-bold text-sm text-slate-900 bg-white border border-slate-300 rounded px-2 py-1"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">{analysis.summaryNotes}</p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <label className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Floors</span>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={analysis.floorsCount}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          floorsCount: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Plot Width (ft)</span>
                    <input
                      type="number"
                      min={24}
                      max={75}
                      value={analysis.estimatedPlotWidthFt}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          estimatedPlotWidthFt: Math.max(24, Math.min(75, Number(e.target.value) || 30)),
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Plot Length (ft)</span>
                    <input
                      type="number"
                      min={34}
                      max={100}
                      value={analysis.estimatedPlotLengthFt}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          estimatedPlotLengthFt: Math.max(34, Math.min(100, Number(e.target.value) || 48)),
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Bedrooms</span>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={analysis.bedrooms}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          bedrooms: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Bathrooms</span>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={analysis.bathrooms}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          bathrooms: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                        })
                      }
                      className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-semibold"
                    />
                  </label>
                  <div className="space-y-0.5">
                    <span className="text-slate-500 font-medium">Roof &amp; Massing</span>
                    <div className="px-2 py-1 border border-slate-200 rounded bg-white font-medium text-slate-800 truncate">
                      {analysis.roofStyle}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Extracted Facade &amp; Interior Spec
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">
                      Facade: {analysis.facadeStyle}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">
                      Plan Form: {analysis.footprintStyle.replace('_', ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">
                      Ceiling: {analysis.ceilingStyle.replace(/_/g, ' ')}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium">
                      Elevation Trim: {analysis.elevationStyle.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-600">Palette:</span>
                  {[
                    { label: 'Ext', hex: analysis.exteriorPaintHex },
                    { label: 'Acc', hex: analysis.accentPaintHex },
                    { label: 'Roof', hex: analysis.roofPaintHex },
                    { label: 'Trim', hex: analysis.trimColorHex },
                    { label: 'Win', hex: analysis.windowFrameHex },
                  ].map((sw) => (
                    <span
                      key={sw.label}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px]"
                    >
                      <span
                        className="w-3 h-3 rounded-sm border border-slate-300"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.label}
                    </span>
                  ))}
                </div>

                {analysis.detectedFeatures.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {analysis.detectedFeatures.map((feat, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px]"
                      >
                        {feat}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="build-house-from-elevation-btn"
                onClick={handleBuildModel}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow"
              >
                <Building2 className="w-4 h-4" />
                Generate Complete 3D House, 2D Plan &amp; BOQ
              </button>
            </>
          ) : (
            <div className="my-auto py-8 text-center space-y-2 text-slate-500">
              <Building2 className="w-9 h-9 mx-auto text-slate-300" />
              <div className="text-xs font-semibold text-slate-700">
                Extracted 3D Blueprint Will Appear Here
              </div>
              <p className="text-[11px] max-w-xs mx-auto leading-relaxed">
                Upload an elevation photo on the left and click Analyze. Once decoded, your house will generate with complete rooms, 2D plans, sit-out, rear external bath, EB meter, electric motor, full MEP, Sand/Cents, and BOQ.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
