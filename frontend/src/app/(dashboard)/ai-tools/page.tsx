"use client";

import { useState, useRef } from "react";
import { api } from "@/services/api";
import { Loader2, Bot, Send, AlertCircle, RefreshCw, ScanFace, ImagePlus, User, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function AIToolsPage() {
    const router = useRouter();

    // Symptom Checker State
    const [symptoms, setSymptoms] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Face Recognition State
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFaceFile, setSelectedFaceFile] = useState<File | null>(null);
    const [facePreviewUrl, setFacePreviewUrl] = useState<string | null>(null);
    const [isRecognizing, setIsRecognizing] = useState(false);
    const [recognizedPatient, setRecognizedPatient] = useState<any | null>(null);

    const handleAnalyze = async () => {
        if (!symptoms.trim()) return;

        try {
            setLoading(true);
            setError(null);
            setResult(null);

            const response = await api.post("/api/ai/symptom_checker", {
                symptoms: symptoms
            });

            // The backend returns { "analysis": "..." }
            setResult(response.data.analysis || "No analysis returned from the AI.");
        } catch (err: any) {
            console.error("AI Analysis failed:", err);
            setError(err.response?.data?.detail || "Failed to analyze symptoms. Make sure the OpenAI API key is configured correctly in the backend.");
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setSymptoms("");
        setResult(null);
        setError(null);
    };

    const handleFaceFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                toast.error("Please upload a valid image file.");
                return;
            }
            setSelectedFaceFile(file);
            setFacePreviewUrl(URL.createObjectURL(file));
            setRecognizedPatient(null);
        }
    };

    const clearFace = () => {
        setFacePreviewUrl(null);
        setSelectedFaceFile(null);
        setRecognizedPatient(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleRecognize = async () => {
        if (!selectedFaceFile) return;

        try {
            setIsRecognizing(true);
            setRecognizedPatient(null);

            const formData = new FormData();
            formData.append('file', selectedFaceFile);

            const response = await api.post("/api/patients/recognize", formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            setRecognizedPatient(response.data);
            toast.success(`Patient recognized with ${response.data.confidence}% confidence.`);
        } catch (error: any) {
            console.error("Face recognition failed:", error);
            const msg = error.response?.data?.detail || "Face not recognized. Please try a clearer photo or enroll the patient.";
            toast.error(msg);
        } finally {
            setIsRecognizing(false);
        }
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                    <Bot className="h-8 w-8 text-blue-600" /> AI Diagnostic Assistant
                </h1>
                <p className="text-slate-500 mt-1">Utilize artificial intelligence to triage symptoms and instantly verify patient identity.</p>
            </div>

            <Tabs defaultValue="symptoms" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6 bg-slate-200/50 p-1">
                    <TabsTrigger value="symptoms" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">
                        <Bot className="w-4 h-4 mr-2" /> Symptom Checker
                    </TabsTrigger>
                    <TabsTrigger value="face" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">
                        <ScanFace className="w-4 h-4 mr-2" /> Face Check-in
                    </TabsTrigger>
                </TabsList>

                {/* --- SYMPTOM CHECKER TAB --- */}
                <TabsContent value="symptoms">
                    <Card className="border-slate-200 shadow-sm border-t-4 border-t-blue-600">
                        <CardHeader>
                            <CardTitle>Symptom Analysis</CardTitle>
                            <CardDescription>
                                Enter a detailed description of the patient's symptoms, duration, and any relevant medical history.
                                Do NOT use this as a replacement for professional medical judgment.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Textarea
                                placeholder="e.g., Patient is a 45-year-old male presenting with a 3-day history of sharp chest pain, exacerbated by deep breathing, accompanied by mild fever and a dry cough."
                                className="min-h-[150px] resize-y"
                                value={symptoms}
                                onChange={(e) => setSymptoms(e.target.value)}
                                disabled={loading}
                            />

                            {error && (
                                <Alert variant="destructive" className="mt-4">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertTitle>Analysis Failed</AlertTitle>
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                            {result && (
                                <div className="mt-6 p-6 bg-slate-50 rounded-lg border border-slate-200">
                                    <div className="flex items-center gap-2 mb-4 text-slate-800 font-semibold">
                                        <Bot className="h-5 w-5 text-blue-600" />
                                        <h3>AI Preliminary Assessment</h3>
                                    </div>
                                    <div className="prose prose-sm max-w-none text-slate-700 whitespace-pre-wrap">
                                        {result.split('\n').map((line, i) => (
                                            <p key={i} className="mb-2">{line}</p>
                                        ))}
                                    </div>
                                    <div className="mt-6 text-xs text-slate-400 bg-white p-3 rounded border border-slate-100 italic">
                                        Disclaimer: This AI-generated assessment is for informational purposes only and is not medical advice.
                                        Always confirm findings using clinical judgment and testing.
                                    </div>
                                </div>
                            )}
                        </CardContent>
                        <CardFooter className="flex justify-between bg-slate-50/50 border-t border-slate-100 px-6 py-4">
                            <Button variant="outline" onClick={handleReset} disabled={loading || (!symptoms && !result && !error)}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Reset
                            </Button>
                            <Button
                                onClick={handleAnalyze}
                                disabled={!symptoms.trim() || loading}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Analyzing...
                                    </>
                                ) : (
                                    <>
                                        <Send className="mr-2 h-4 w-4" />
                                        Generate Insights
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </Card>
                </TabsContent>

                {/* --- FACE CHECK-IN TAB --- */}
                <TabsContent value="face">
                    <Card className="border-slate-200 shadow-sm border-t-4 border-t-blue-600">
                        <CardHeader>
                            <CardTitle>Biometric Check-in</CardTitle>
                            <CardDescription>
                                Upload a photo of the patient's face to quickly pull up their medical records.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={handleFaceFileChange}
                            />

                            <div className="flex flex-col items-center justify-center p-4">
                                {!facePreviewUrl ? (
                                    <div
                                        className="relative rounded-lg overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer mb-6 w-full max-w-md aspect-video flex flex-col items-center justify-center text-slate-500"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <ImagePlus className="h-10 w-10 mb-2 text-slate-400" />
                                        <p className="text-sm font-medium">Click to upload a patient photo</p>
                                    </div>
                                ) : (
                                    <div className="relative rounded-lg overflow-hidden border-2 border-slate-200 bg-slate-100 mb-6 w-full max-w-md aspect-video flex items-center justify-center">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={facePreviewUrl} alt="Selected Face" className="w-full h-full object-cover" />
                                    </div>
                                )}

                                {recognizedPatient && recognizedPatient.patient && (
                                    <div className="w-full p-4 mb-6 border border-green-200 bg-green-50 rounded-xl flex justify-between items-center">
                                        <div className="flex items-center gap-4">
                                            <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-lg">
                                                {recognizedPatient.patient.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="text-sm text-green-600 font-medium">Identity Verified ({recognizedPatient.confidence}% Match)</p>
                                                <h4 className="text-lg font-bold text-slate-900">{recognizedPatient.patient.name}</h4>
                                                <p className="text-xs text-slate-500">ID: {recognizedPatient.patient._id}</p>
                                            </div>
                                        </div>
                                        <Button
                                            className="bg-green-600 hover:bg-green-700"
                                            onClick={() => router.push(`/patients/${recognizedPatient.patient._id}`)}
                                        >
                                            <User className="w-4 h-4 mr-2" /> View Profile
                                        </Button>
                                    </div>
                                )}

                                <div className="flex gap-4 w-full max-w-md">
                                    {!facePreviewUrl ? (
                                        <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => fileInputRef.current?.click()}>
                                            <ImagePlus className="mr-2 h-4 w-4" /> Select Photo
                                        </Button>
                                    ) : (
                                        <>
                                            <Button variant="outline" className="flex-1" onClick={clearFace} disabled={isRecognizing}>
                                                Clear
                                            </Button>
                                            <Button
                                                className="flex-1 bg-slate-900 hover:bg-slate-800"
                                                onClick={handleRecognize}
                                                disabled={isRecognizing || !!recognizedPatient}
                                            >
                                                {isRecognizing ? (
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                ) : (
                                                    <ScanFace className="mr-2 h-4 w-4" />
                                                )}
                                                {isRecognizing ? 'Scanning...' : recognizedPatient ? 'Verified' : 'Verify Identity'}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
