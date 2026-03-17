"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Plus, Stethoscope, Clock, CheckCircle2, User, ExternalLink, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import Link from "next/link";
import AddToQueueDialog from "@/components/queue/AddToQueueDialog";

interface QueueItem {
    _id: string;
    token_number: number;
    patient_id: string;
    patient_name?: string;
    doctor_id: string;
    doctor_name?: string;
    symptoms?: string;
    triage_priority?: string;
    status: string;
    created_at: string;
    joined_at?: string;
    called_at?: string;
}

export default function QueuePage() {
    const { user } = useAuth();
    const [serving, setServing] = useState<QueueItem[]>([]);
    const [waiting, setWaiting] = useState<QueueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

    const fetchQueue = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/queue/live");
            setServing(response.data.serving || []);
            setWaiting(response.data.upcoming || []);
        } catch (error) {
            console.error("Failed to fetch queue:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchQueue();
        // Auto-refresh every 15 seconds
        const interval = setInterval(fetchQueue, 15000);
        return () => clearInterval(interval);
    }, []);

    const handleStartConsultation = async (queueId: string) => {
        try {
            await api.put(`/api/queue/status/${queueId}?status=in_progress`);
            toast.success("Patient moved to consultation");
            fetchQueue();
        } catch (error) {
            toast.error("Failed to update status");
        }
    };

    const handleComplete = async (queueId: string) => {
        try {
            await api.put(`/api/queue/status/${queueId}?status=completed`);
            toast.success("Consultation completed — patient discharged");
            fetchQueue();
        } catch (error) {
            toast.error("Failed to complete");
        }
    };

    const handleSkip = async (queueId: string) => {
        try {
            await api.put(`/api/queue/status/${queueId}?status=skipped`);
            toast.info("Patient skipped");
            fetchQueue();
        } catch (error) {
            toast.error("Failed to skip");
        }
    };

    const getPriorityColor = (priority?: string) => {
        if (!priority) return "bg-slate-100 text-slate-700";
        if (priority.includes("Red")) return "bg-red-100 text-red-800 border-red-200";
        if (priority.includes("Yellow")) return "bg-amber-100 text-amber-800 border-amber-200";
        return "bg-green-100 text-green-800 border-green-200";
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Patient Queue</h1>
                    <p className="text-slate-500 mt-1">Manage the waiting line, consultations, and patient flow.</p>
                </div>
                <div className="flex gap-2">
                    {(user?.role === 'admin' || user?.role === 'receptionist') && (
                        <Button onClick={() => setIsAddDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                            <Plus className="mr-2 h-4 w-4" />
                            Add to Queue
                        </Button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center items-center p-12 min-h-[400px]">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
            ) : serving.length === 0 && waiting.length === 0 ? (
                <Card className="border-slate-200">
                    <CardContent className="flex flex-col items-center justify-center py-20 text-slate-500">
                        <Stethoscope className="h-16 w-16 text-slate-300 mb-6" />
                        <h3 className="text-xl font-medium text-slate-900">Queue is Empty</h3>
                        <p className="text-slate-500 mt-2 text-center max-w-md">
                            No patients are currently waiting. Add a patient to the queue to begin.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-8">
                    {/* Currently Being Served */}
                    {serving.length > 0 && (
                        <div>
                            <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                                <span className="w-2 h-2 bg-blue-500 rounded-full mr-2 animate-pulse" />
                                In Consultation ({serving.length})
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {serving.map((item) => (
                                    <Card key={item._id} className="border-blue-200 shadow-sm bg-blue-50/30 relative overflow-hidden">
                                        <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500" />
                                        <CardHeader className="pb-2">
                                            <div className="flex justify-between items-start">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-mono bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                                                            #{item.token_number}
                                                        </span>
                                                        <Badge className="bg-blue-100 text-blue-800 text-xs">In Progress</Badge>
                                                    </div>
                                                    <CardTitle className="text-lg flex items-center gap-2">
                                                        <User className="h-4 w-4 text-slate-400" />
                                                        <Link href={`/patients/${item.patient_id}`} className="hover:text-blue-600 hover:underline transition-colors">
                                                            {item.patient_name || 'Unknown Patient'}
                                                        </Link>
                                                    </CardTitle>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            <div className="text-sm text-slate-600">
                                                <span className="font-medium">Doctor:</span> {item.doctor_id}
                                            </div>
                                            {item.symptoms && (
                                                <div className="text-sm">
                                                    <span className="font-medium text-slate-700">Symptoms:</span>
                                                    <span className="text-slate-500 ml-1">{item.symptoms}</span>
                                                </div>
                                            )}
                                            {item.triage_priority && (
                                                <Badge variant="outline" className={`text-xs ${getPriorityColor(item.triage_priority)}`}>
                                                    {item.triage_priority}
                                                </Badge>
                                            )}

                                            {/* Doctor Actions — only doctors can prescribe/discharge */}
                                            {user?.role === 'doctor' && (
                                                <div className="flex flex-col gap-2 pt-2 border-t border-blue-100">
                                                    <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
                                                        <Link href={`/patients/${item.patient_id}`}>
                                                            <ExternalLink className="mr-2 h-4 w-4" />
                                                            View Patient & Prescribe
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        className="w-full bg-white hover:bg-green-50 hover:text-green-700 hover:border-green-200"
                                                        onClick={() => handleComplete(item._id)}
                                                    >
                                                        <CheckCircle2 className="mr-2 h-4 w-4" />
                                                        Complete & Discharge
                                                    </Button>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Waiting Queue */}
                    {waiting.length > 0 && (
                        <div>
                            <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center">
                                <Clock className="h-4 w-4 text-amber-500 mr-2" />
                                Waiting ({waiting.length})
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {waiting.map((item) => (
                                    <Card key={item._id} className="border-slate-200 shadow-sm relative overflow-hidden">
                                        <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-400" />
                                        <CardHeader className="pb-2">
                                            <div className="flex justify-between items-start">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                                                            #{item.token_number}
                                                        </span>
                                                        <Badge variant="secondary" className="bg-amber-100 text-amber-800 text-xs">
                                                            Waiting
                                                        </Badge>
                                                    </div>
                                                    <CardTitle className="text-lg flex items-center gap-2">
                                                        <User className="h-4 w-4 text-slate-400" />
                                                        <Link href={`/patients/${item.patient_id}`} className="hover:text-blue-600 hover:underline transition-colors">
                                                            {item.patient_name || 'Unknown Patient'}
                                                        </Link>
                                                    </CardTitle>
                                                    <CardDescription className="flex items-center text-xs">
                                                        <Clock className="mr-1 h-3 w-3" />
                                                        Joined {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            <div className="text-sm text-slate-600">
                                                <span className="font-medium">Assigned:</span> {item.doctor_id}
                                            </div>
                                            {item.symptoms && (
                                                <div className="text-sm">
                                                    <span className="font-medium text-slate-700">Symptoms:</span>
                                                    <span className="text-slate-500 ml-1">{item.symptoms}</span>
                                                </div>
                                            )}
                                            {item.triage_priority && (
                                                <Badge variant="outline" className={`text-xs ${getPriorityColor(item.triage_priority)}`}>
                                                    {item.triage_priority}
                                                </Badge>
                                            )}

                                            {/* Doctor-only Actions */}
                                            {user?.role === 'doctor' && (
                                                <div className="flex gap-2 pt-2 border-t border-slate-100">
                                                    <Button
                                                        className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                                                        onClick={() => handleStartConsultation(item._id)}
                                                    >
                                                        <Stethoscope className="mr-2 h-4 w-4" />
                                                        Begin
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        className="text-slate-400 hover:text-red-600 hover:border-red-200"
                                                        onClick={() => handleSkip(item._id)}
                                                        title="Skip patient"
                                                    >
                                                        <XCircle className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            <AddToQueueDialog
                open={isAddDialogOpen}
                onOpenChange={setIsAddDialogOpen}
                onSuccess={fetchQueue}
            />
        </div>
    );
}
