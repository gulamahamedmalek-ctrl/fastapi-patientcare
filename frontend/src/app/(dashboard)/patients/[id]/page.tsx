"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, ArrowLeft, Download, User, Activity, FileText, Plus, FileUp, DownloadCloud, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import AddMedicalRecordDialog from "@/components/patients/AddMedicalRecordDialog";
import FaceRegistrationDialog from "@/components/patients/FaceRegistrationDialog";
import UploadReportDialog from "@/components/patients/UploadReportDialog";
import { ScanFace } from "lucide-react";

interface PatientDetails {
    patient: {
        _id: string;
        name: string;
        age: number;
        weight: number;
        height: number;
        phone?: string;
        email?: string;
        address?: string;
        gender?: string;
        blood_group?: string;
        medical_history?: string;
        created_at?: string;
        lab_reports?: {
            filename: string;
            url: string;
            uploaded_at: string;
            test_name?: string;
        }[];
    };
    medical_records: any[];
}

export default function PatientDetailsPage() {
    const params = useParams();
    const router = useRouter();
    const patientId = params.id as string;
    const { user } = useAuth();

    const [data, setData] = useState<PatientDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [qrLoading, setQrLoading] = useState(false);
    const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
    const [isFaceDialogOpen, setIsFaceDialogOpen] = useState(false);
    const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
    const [downloadingPdf, setDownloadingPdf] = useState<string | null>(null);

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                const response = await api.get(`/api/patients/${patientId}`);
                setData(response.data);
            } catch (error) {
                console.error("Failed to fetch patient details:", error);
            } finally {
                setLoading(false);
            }
        };

        if (patientId) {
            fetchDetails();
        }
    }, [patientId]);

    const refreshPatient = async () => {
        try {
            const response = await api.get(`/api/patients/${patientId}`);
            setData(response.data);
        } catch (error) {
            console.error("Failed to refresh patient details:", error);
        }
    };

    const downloadQR = async () => {
        try {
            setQrLoading(true);
            const response = await api.get(`/api/patients/${patientId}/qr`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `EmergencyCard_${patientId}.png`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Failed to download QR code:", error);
        } finally {
            setQrLoading(false);
        }
    };

    const downloadPrescription = async (recordId: string) => {
        try {
            setDownloadingPdf(recordId);
            const response = await api.get(`/api/medical/prescription/${recordId}/pdf`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Prescription_${recordId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Failed to download prescription:", error);
        } finally {
            setDownloadingPdf(null);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-full min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!data) {
        return (
            <div className="text-center py-12">
                <h3 className="text-lg font-semibold text-slate-900">Patient not found</h3>
                <Button variant="link" onClick={() => router.push('/patients')}>
                    Return to Patients List
                </Button>
            </div>
        );
    }

    const { patient, medical_records } = data;

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => router.push('/patients')}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Patient Profile</h1>
                    <p className="text-slate-500 mt-1">View specialized demographics and medical history.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Demographic Card */}
                <Card className="col-span-1 border-slate-200">
                    <CardHeader className="text-center pb-2">
                        <div className="flex justify-center mb-4">
                            <Avatar className="h-24 w-24">
                                <AvatarFallback className="text-3xl bg-blue-100 text-blue-600">
                                    {patient.name.charAt(0)}
                                </AvatarFallback>
                            </Avatar>
                        </div>
                        <CardTitle className="text-xl">{patient.name}</CardTitle>
                        <CardDescription>ID: {patient._id}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="divide-y divide-slate-100">
                            <div className="py-3 flex justify-between items-center">
                                <span className="text-sm text-slate-500 font-medium flex items-center">
                                    <User className="mr-2 h-4 w-4" /> Age
                                </span>
                                <span className="text-sm font-semibold">{patient.age} yrs</span>
                            </div>
                            <div className="py-3 flex justify-between items-center">
                                <span className="text-sm text-slate-500 font-medium flex items-center">
                                    <Activity className="mr-2 h-4 w-4" /> Vitals
                                </span>
                                <span className="text-sm font-semibold">{patient.height}cm / {patient.weight}kg</span>
                            </div>
                            <div className="py-3 flex justify-between items-center">
                                <span className="text-sm text-slate-500 font-medium">Registered</span>
                                <span className="text-sm font-semibold">
                                    {patient.created_at ? new Date(patient.created_at).toLocaleDateString() : 'N/A'}
                                </span>
                            </div>
                            {patient.phone && (
                                <div className="py-3 flex justify-between items-center">
                                    <span className="text-sm text-slate-500 font-medium">Phone</span>
                                    <span className="text-sm font-semibold">{patient.phone}</span>
                                </div>
                            )}
                            {patient.email && (
                                <div className="py-3 flex justify-between items-center">
                                    <span className="text-sm text-slate-500 font-medium">Email</span>
                                    <span className="text-sm font-semibold text-xs">{patient.email}</span>
                                </div>
                            )}
                            {patient.gender && (
                                <div className="py-3 flex justify-between items-center">
                                    <span className="text-sm text-slate-500 font-medium">Gender</span>
                                    <span className="text-sm font-semibold">{patient.gender}</span>
                                </div>
                            )}
                            {patient.blood_group && (
                                <div className="py-3 flex justify-between items-center">
                                    <span className="text-sm text-slate-500 font-medium">Blood Group</span>
                                    <span className="text-sm font-semibold">{patient.blood_group}</span>
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex flex-col gap-2">
                            <Button
                                className="w-full bg-slate-900 hover:bg-slate-800"
                                onClick={downloadQR}
                                disabled={qrLoading}
                            >
                                {qrLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                                Download Emergency QR
                            </Button>

                            {(user?.role === 'admin' || user?.role === 'receptionist' || user?.role === 'doctor') && (
                                <Button
                                    variant="outline"
                                    className="w-full border-blue-200 text-blue-700 hover:bg-blue-50"
                                    onClick={() => setIsFaceDialogOpen(true)}
                                >
                                    <ScanFace className="mr-2 h-4 w-4" />
                                    Register Face ID
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* History & Appointments */}
                <Card className="col-span-1 md:col-span-2 border-slate-200">
                    <Tabs defaultValue="records" className="w-full">
                        <CardHeader className="pb-0 border-b border-slate-100">
                            <TabsList className="bg-transparent border-b-0 space-x-2">
                                <TabsTrigger
                                    value="records"
                                    className="data-[state=active]:bg-white data-[state=active]:border-b-2 data-[state=active]:border-blue-600 data-[state=active]:rounded-none data-[state=active]:shadow-none"
                                >
                                    Medical Records
                                </TabsTrigger>
                                <TabsTrigger
                                    value="labs"
                                    className="data-[state=active]:bg-white data-[state=active]:border-b-2 data-[state=active]:border-blue-600 data-[state=active]:rounded-none data-[state=active]:shadow-none"
                                >
                                    Lab Reports
                                </TabsTrigger>
                            </TabsList>
                        </CardHeader>
                        <CardContent className="p-6">
                            <TabsContent value="records" className="mt-0">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-lg font-semibold text-slate-900">Consultation History</h3>
                                    {(user?.role === 'admin' || user?.role === 'doctor') && (
                                        <Button size="sm" onClick={() => setIsRecordDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                                            <Plus className="mr-2 h-4 w-4" /> Add Record
                                        </Button>
                                    )}
                                </div>
                                {medical_records.length === 0 ? (
                                    <div className="flex justify-center items-center flex-col py-12 text-slate-500">
                                        <FileText className="h-12 w-12 text-slate-300 mb-3" />
                                        <p>No medical records found for this patient.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4 m-0">
                                        {medical_records.map((record) => (
                                            <div key={record._id} className="p-4 rounded-lg border border-slate-100 bg-slate-50/50">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <h4 className="font-semibold text-slate-900">{record.diagnosis || "General Record"}</h4>
                                                        <span className="text-xs text-slate-500 mt-1 inline-block">
                                                            {record.visit_date ? new Date(record.visit_date).toLocaleDateString() : (record.date ? new Date(record.date).toLocaleDateString() : 'N/A')}
                                                        </span>
                                                    </div>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => downloadPrescription(record._id)}
                                                        disabled={downloadingPdf === record._id}
                                                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8"
                                                    >
                                                        {downloadingPdf === record._id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                                        ) : (
                                                            <DownloadCloud className="h-4 w-4 mr-2" />
                                                        )}
                                                        <span className="text-xs">RX PDF</span>
                                                    </Button>
                                                </div>
                                                <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                                                    <span className="font-medium text-slate-700">Symptoms:</span> {record.symptoms || 'N/A'}
                                                </p>
                                                <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                                                    <span className="font-medium text-slate-700">Rx:</span> {record.prescription || record.treatment || record.notes || 'No details'}
                                                </p>
                                                {record.doctor_name && (
                                                    <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-200">
                                                        Attending: Dr. {record.doctor_name}
                                                    </p>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </TabsContent>

                            <TabsContent value="labs" className="mt-0">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-lg font-semibold text-slate-900">Lab & Test Reports</h3>
                                    {(user?.role === 'admin' || user?.role === 'doctor' || user?.role === 'nurse') && (
                                        <Button size="sm" onClick={() => setIsUploadDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                                            <FileUp className="mr-2 h-4 w-4" /> Upload Report
                                        </Button>
                                    )}
                                </div>

                                {!patient.lab_reports || patient.lab_reports.length === 0 ? (
                                    <div className="flex justify-center items-center flex-col py-12 text-slate-500">
                                        <FileUp className="h-12 w-12 text-slate-300 mb-3" />
                                        <p>No lab reports uploaded yet.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 m-0">
                                        {patient.lab_reports.map((report, idx) => (
                                            <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-white hover:border-blue-300 transition-colors flex justify-between items-center group">
                                                <div className="flex items-center gap-3 overflow-hidden">
                                                    <div className="p-2 bg-blue-50 text-blue-600 rounded">
                                                        <FileText className="h-5 w-5" />
                                                    </div>
                                                    <div className="truncate">
                                                        <p className="text-sm font-medium text-slate-800 truncate" title={report.filename}>
                                                            {report.filename}
                                                        </p>
                                                        <span className="text-xs text-slate-500">
                                                            {new Date(report.uploaded_at).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                </div>
                                                {/* Hardcode the API base URL if they navigate directly */}
                                                <Button variant="ghost" size="icon" asChild className="text-slate-400 group-hover:text-blue-600 shrink-0">
                                                    <a href={`http://127.0.0.1:8000${report.url}`} target="_blank" rel="noopener noreferrer">
                                                        <ExternalLink className="h-4 w-4" />
                                                    </a>
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </TabsContent>
                        </CardContent>
                    </Tabs>
                </Card>
            </div>

            <AddMedicalRecordDialog
                open={isRecordDialogOpen}
                onOpenChange={setIsRecordDialogOpen}
                patientId={patientId}
                onSuccess={refreshPatient}
            />

            <FaceRegistrationDialog
                open={isFaceDialogOpen}
                onOpenChange={setIsFaceDialogOpen}
                patientId={patientId}
                onSuccess={refreshPatient}
            />

            <UploadReportDialog
                open={isUploadDialogOpen}
                onOpenChange={setIsUploadDialogOpen}
                patientId={patientId}
                onSuccess={refreshPatient}
            />
        </div>
    );
}
