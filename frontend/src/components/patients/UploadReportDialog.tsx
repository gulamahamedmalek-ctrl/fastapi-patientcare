import { useState, useRef } from "react";
import { api } from "@/services/api";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, FileUp, X, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface UploadReportDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    patientId: string;
    onSuccess?: () => void;
}

export default function UploadReportDialog({ open, onOpenChange, patientId, onSuccess }: UploadReportDialogProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploaded, setIsUploaded] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Keep it broad, but usually PDFs or images
            if (file.size > 10 * 1024 * 1024) { // 10MB Limit
                toast.error("File size must be under 10MB");
                return;
            }
            setSelectedFile(file);
            setIsUploaded(false);
        }
    };

    const clearFile = () => {
        setSelectedFile(null);
        setIsUploaded(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleUpload = async () => {
        if (!selectedFile) return;

        try {
            setIsLoading(true);

            const formData = new FormData();
            formData.append("patient_id", patientId);
            formData.append("file", selectedFile);

            await api.post(`/api/medical/upload_report`, formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });

            toast.success("Lab report uploaded successfully.");
            setIsUploaded(true);

            setTimeout(() => {
                onOpenChange(false);
                clearFile();
                if (onSuccess) onSuccess();
            }, 1000);

        } catch (error: any) {
            console.error("Upload failed:", error);
            const msg = error.response?.data?.detail || "Failed to upload report.";
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Upload Lab Report</DialogTitle>
                    <DialogDescription>
                        Attach external blood tests, X-Rays, or clinical reports to this patient's profile.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4 py-4">
                    <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                    />

                    {!selectedFile ? (
                        <div
                            className="relative rounded-lg overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer w-full py-12 flex flex-col items-center justify-center text-slate-500"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <FileUp className="h-10 w-10 mb-2 text-slate-400" />
                            <p className="text-sm font-medium">Click to select PDF or Image</p>
                            <p className="text-xs text-slate-400 mt-1">Maximum size: 10MB</p>
                        </div>
                    ) : (
                        <div className="p-4 border border-blue-200 bg-blue-50 rounded-lg flex items-center justify-between">
                            <div className="flex items-center gap-3 overflow-hidden">
                                <div className="p-2 bg-blue-100 text-blue-700 rounded-md">
                                    <FileUp className="h-5 w-5" />
                                </div>
                                <div className="truncate">
                                    <p className="text-sm font-medium text-slate-900 truncate">{selectedFile.name}</p>
                                    <p className="text-xs text-slate-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                                </div>
                            </div>
                            <Button variant="ghost" size="icon" onClick={clearFile} disabled={isLoading || isUploaded} className="text-slate-500 hover:text-red-500 shrink-0">
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    )}

                    <Button
                        onClick={handleUpload}
                        disabled={!selectedFile || isLoading || isUploaded}
                        className={`w-full ${isUploaded ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                    >
                        {isLoading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : isUploaded ? (
                            <CheckCircle2 className="mr-2 h-4 w-4" />
                        ) : (
                            <Upload className="mr-2 h-4 w-4" />
                        )}
                        {isUploaded ? 'Uploaded Successfully' : 'Upload Report'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
