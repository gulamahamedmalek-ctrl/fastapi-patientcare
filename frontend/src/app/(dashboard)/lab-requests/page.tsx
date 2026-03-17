"use client";

import { useEffect, useState, useRef } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Search, ChevronLeft, ChevronRight, CheckCircle2, XCircle, FlaskConical, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LabRequest {
    _id: string;
    patient_id: string;
    patient_name: string;
    doctor_name: string;
    medical_record_id: string;
    test_name: string;
    notes?: string;
    status: 'pending' | 'completed' | 'cancelled';
    created_at: string;
    result_url?: string;
    completed_at?: string;
}

export default function LabRequestsPage() {
    const { user } = useAuth();
    const [requests, setRequests] = useState<LabRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("pending");

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

    const fetchRequests = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/labs/requests", {
                params: { search, status: statusFilter, limit, page }
            });
            setRequests(response.data.data || []);
            setTotal(response.data.total || 0);
        } catch (error) {
            console.error("Failed to fetch lab requests:", error);
            toast.error("Failed to load lab requests");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setPage(1);
    }, [search, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => fetchRequests(), 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter, page]);

    const handleUploadClick = (requestId: string) => {
        fileInputRefs.current[requestId]?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>, requestId: string) => {
        const file = event.target.files?.[0];
        if (!file) return;

        // Ask for optional fee
        const feeInput = window.prompt("Enter lab fee to bill the patient (or leave blank/0 for free):", "0");
        const fee = parseFloat(feeInput || "0");

        if (isNaN(fee) || fee < 0) {
            toast.error("Invalid fee entered. Upload cancelled.");
            if (fileInputRefs.current[requestId]) {
                fileInputRefs.current[requestId]!.value = "";
            }
            return;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("cost", fee.toString());

        try {
            toast.info("Uploading result...", { id: `upload-${requestId}` });
            await api.post(`/api/labs/requests/${requestId}/upload_result`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            toast.success("Lab result uploaded and completed successfully!", { id: `upload-${requestId}` });
            fetchRequests();
        } catch (error: any) {
            console.error("Upload failed", error);
            toast.error(error.response?.data?.detail || "Failed to upload result.", { id: `upload-${requestId}` });
        } finally {
            if (fileInputRefs.current[requestId]) {
                fileInputRefs.current[requestId]!.value = ""; // Reset input
            }
        }
    };

    const handleCancel = async (requestId: string) => {
        if (!confirm("Are you sure you want to cancel this lab request?")) return;

        try {
            await api.put(`/api/labs/requests/${requestId}/cancel`);
            toast.success("Lab request cancelled");
            fetchRequests();
        } catch (error) {
            console.error("Cancellation failed", error);
            toast.error("Failed to cancel lab request");
        }
    };

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Lab Requests</h1>
                    <p className="text-slate-500 mt-1">Manage, fulfill, and upload pending diagnostic lab tests.</p>
                </div>
            </div>

            <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-white border-b border-slate-100 pb-4">
                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full">
                        <div className="relative flex-1 max-w-md">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                type="search"
                                placeholder="Search by patient name..."
                                className="pl-9 bg-slate-50 border-slate-200"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant={statusFilter === "" ? "default" : "outline"}
                                onClick={() => setStatusFilter("")}
                                className={statusFilter === "" ? "bg-blue-600" : ""}
                            >
                                All
                            </Button>
                            <Button
                                variant={statusFilter === "pending" ? "default" : "outline"}
                                onClick={() => setStatusFilter("pending")}
                                className={statusFilter === "pending" ? "bg-amber-600 hover:bg-amber-700" : "text-amber-600 border-amber-200"}
                            >
                                Pending
                            </Button>
                            <Button
                                variant={statusFilter === "completed" ? "default" : "outline"}
                                onClick={() => setStatusFilter("completed")}
                                className={statusFilter === "completed" ? "bg-emerald-600 hover:bg-emerald-700" : "text-emerald-600 border-emerald-200"}
                            >
                                Completed
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center items-center p-12">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : requests.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <FlaskConical className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No Requests Found</h3>
                            <p className="text-sm mt-1 mb-4 text-center max-w-sm">No lab test requests matching your criteria.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Date</TableHead>
                                            <TableHead className="font-semibold">Patient & Doctor</TableHead>
                                            <TableHead className="font-semibold">Test Details</TableHead>
                                            <TableHead className="font-semibold">Status</TableHead>
                                            <TableHead className="font-semibold text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {requests.map((req) => (
                                            <TableRow key={req._id} className="hover:bg-slate-50">
                                                <TableCell className="text-slate-500 text-sm whitespace-nowrap">
                                                    {new Date(req.created_at).toLocaleDateString()} <br />
                                                    <span className="text-xs">{new Date(req.created_at).toLocaleTimeString()}</span>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-slate-900">{req.patient_name}</div>
                                                    <div className="text-xs text-slate-500">Dr. {req.doctor_name}</div>
                                                </TableCell>
                                                <TableCell className="max-w-[250px]">
                                                    <p className="font-medium text-slate-900">{req.test_name}</p>
                                                    {req.notes && (
                                                        <p className="text-xs text-slate-500 truncate mt-0.5" title={req.notes}>
                                                            Notes: {req.notes}
                                                        </p>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            req.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                req.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                                    'bg-slate-50 text-slate-700 border-slate-200'
                                                        }
                                                    >
                                                        {req.status.toUpperCase()}
                                                    </Badge>
                                                    {req.result_url && (
                                                        <div className="mt-2">
                                                            <a href={`${process.env.NEXT_PUBLIC_API_URL}${req.result_url}`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline flex items-center">
                                                                View Result
                                                            </a>
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {req.status === 'pending' && (
                                                        <div className="flex justify-end gap-2">
                                                            <input
                                                                type="file"
                                                                className="hidden"
                                                                accept=".pdf,.jpg,.jpeg,.png"
                                                                ref={el => { fileInputRefs.current[req._id] = el; }}
                                                                onChange={(e) => handleFileChange(e, req._id)}
                                                            />
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                onClick={() => handleUploadClick(req._id)}
                                                            >
                                                                <Upload className="h-4 w-4 mr-1" /> Upload PDF
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-slate-400 hover:text-red-600"
                                                                onClick={() => handleCancel(req._id)}
                                                            >
                                                                <XCircle className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {req.status === 'completed' && req.completed_at && (
                                                        <div className="text-xs text-slate-400">
                                                            Completed: {new Date(req.completed_at).toLocaleDateString()}
                                                        </div>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination */}
                            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                                <div className="text-sm text-slate-500">
                                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, total)}</span> of <span className="font-medium">{total}</span>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                                        <ChevronLeft className="h-4 w-4 mr-1" /> Prev
                                    </Button>
                                    <div className="text-sm font-medium px-2">Page {page} of {totalPages}</div>
                                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                                        Next <ChevronRight className="h-4 w-4 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
