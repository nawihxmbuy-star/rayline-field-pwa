"use client";

import { useRef } from "react";
import SignatureCanvas from "react-signature-canvas";
import { RotateCcw } from "lucide-react";

interface SignaturePadProps {
  onChange: (dataUrl: string | null) => void;
}

export function SignaturePad({ onChange }: SignaturePadProps) {
  const sigRef = useRef<SignatureCanvas | null>(null);

  const handleEnd = () => {
    if (!sigRef.current || sigRef.current.isEmpty()) {
      onChange(null);
      return;
    }
    onChange(sigRef.current.getTrimmedCanvas().toDataURL("image/png"));
  };

  const handleClear = () => {
    sigRef.current?.clear();
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-base font-bold text-slate-900">
          ลายเซ็นลูกค้าตรวจรับงาน
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 active:bg-slate-100"
        >
          <RotateCcw className="h-4 w-4" />
          ล้างลายเซ็น
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border-2 border-slate-400 bg-white">
        <SignatureCanvas
          ref={sigRef}
          penColor="#0f172a"
          onEnd={handleEnd}
          canvasProps={{
            className: "h-44 w-full touch-none",
          }}
        />
      </div>
      <p className="text-xs font-medium text-slate-600">
        ให้ลูกค้าใช้นิ้วเซ็นในกรอบด้านบนก่อนกดปิดงาน
      </p>
    </div>
  );
}
