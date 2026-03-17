import { useState, useRef } from "react";
import { api } from "@/services/api";
import { Loader2, ImagePlus, Upload, CheckCircle2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface FaceRegistrationDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    patientId: string;
    onSuccess?: () => void;
}

export default function FaceRegistrationDialog({ open, onOpenChange, patientId, onSuccess }: FaceRegistrationDialogProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploaded, setIsUploaded] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                toast.error("Please upload a valid image file.");
                return;
            }
            setSelectedFile(file);
            setPreviewUrl(URL.createObjectURL(file));
            setIsUploaded(false);
        }
    };

    const retake = () => {
        setPreviewUrl(null);
        setSelectedFile(null);
        setIsUploaded(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const uploadFace = async () => {
        if (!selectedFile) return;

        try {
            setIsLoading(true);

            const formData = new FormData();
            formData.append('file', selectedFile);

            await api.post(`/api/patients/${patientId}/register_face`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            toast.success("Face successfully registered.");
            setIsUploaded(true);

            setTimeout(() => {
                onOpenChange(false);
                retake();
                if (onSuccess) onSuccess();
            }, 1000);

        } catch (error: any) {
            console.error("Face registration failed:", error);
            const msg = error.response?.data?.detail || "Failed to register face. Ensure the photo contains exactly one face.";
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Upload Biometric Face ID</DialogTitle>
                    <DialogDescription>
                        Upload a clear, front-facing image of the patient to enable instant check-in.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col items-center justify-center p-4">
                    <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                    />

                    {!previewUrl ? (
                        <div
                            className="relative rounded-lg overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer mb-4 w-full aspect-video flex flex-col items-center justify-center text-slate-500"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <ImagePlus className="h-10 w-10 mb-2 text-slate-400" />
                            <p className="text-sm font-medium">Click to select a photo</p>
                        </div>
                    ) : (
                        <div className="relative rounded-lg overflow-hidden border-2 border-slate-200 bg-slate-100 mb-4 w-full aspect-video flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={previewUrl} alt="Selected Face" className="w-full h-full object-cover" />
                        </div>
                    )}

                    <div className="flex gap-4 w-full">
                        {!previewUrl ? (
                            <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => fileInputRef.current?.click()}>
                                <ImagePlus className="mr-2 h-4 w-4" /> Browse Files
                            </Button>
                        ) : (
                            <>
                                <Button variant="outline" className="flex-1" onClick={retake} disabled={isLoading || isUploaded}>
                                    <X className="mr-2 h-4 w-4" /> clear
                                </Button>
                                <Button
                                    className={`flex-1 ${isUploaded ? 'bg-green-600 hover:bg-green-700' : 'bg-slate-900 hover:bg-slate-800'}`}
                                    onClick={uploadFace}
                                    disabled={isLoading || isUploaded}
                                >
                                    {isLoading ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : isUploaded ? (
                                        <CheckCircle2 className="mr-2 h-4 w-4" />
                                    ) : (
                                        <Upload className="mr-2 h-4 w-4" />
                                    )}
                                    {isUploaded ? 'Registered' : 'Save Face ID'}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
