"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Plus, Search, Users, ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Trash2 } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import AddPatientDialog from "./AddPatientDialog";

interface Patient {
    _id: string;
    name: string;
    age: number;
    weight: number;
    height: number;
    gender?: string;
    blood_type?: string;
    created_at?: string;
}

export default function PatientsPage() {
    const { user } = useAuth();
    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [exporting, setExporting] = useState(false);
    const router = useRouter();

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fetchPatients = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/patients", {
                params: { search, limit, page }
            });
            setPatients(response.data.data);
            setTotal(response.data.total);
        } catch (error) {
            console.error("Failed to fetch patients:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleExport = async (format: 'excel' | 'pdf') => {
        try {
            setExporting(true);
            const response = await api.get(`/api/export/patients?format=${format}`, {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `patients_export.${format === 'excel' ? 'xlsx' : 'pdf'}`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success(`Exported to ${format.toUpperCase()} successfully`);
        } catch (error) {
            console.error("Failed to export:", error);
            toast.error(`Failed to export data to ${format.toUpperCase()}`);
        } finally {
            setExporting(false);
        }
    };

    // When search changes, reset to page 1
    useEffect(() => {
        setPage(1);
    }, [search]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchPatients();
        }, 300);
        return () => clearTimeout(timer);
    }, [search, page]);

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Patients</h1>
                    <p className="text-slate-500 mt-1">Manage patient records and demographics.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        className="bg-white"
                        onClick={() => handleExport('excel')}
                        disabled={exporting || patients.length === 0}
                    >
                        <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                        Excel
                    </Button>
                    <Button
                        variant="outline"
                        className="bg-white"
                        onClick={() => handleExport('pdf')}
                        disabled={exporting || patients.length === 0}
                    >
                        <FileText className="mr-2 h-4 w-4 text-red-600" />
                        PDF
                    </Button>
                    {(user?.role === 'admin' || user?.role === 'receptionist' || user?.role === 'doctor') && (
                        <Button onClick={() => setIsAddDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                            <Plus className="mr-2 h-4 w-4" />
                            New Patient
                        </Button>
                    )}
                </div>
            </div>

            <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-white border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-4 w-full md:w-1/3">
                        <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                type="search"
                                placeholder="Search patients by name..."
                                className="pl-9 bg-slate-50 border-slate-200"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center items-center p-12">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : patients.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <Users className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No patients found</h3>
                            <p className="text-sm mt-1 mb-4">Get started by adding a new patient to the system.</p>
                            {(user?.role === 'admin' || user?.role === 'receptionist' || user?.role === 'doctor') && (
                                <Button variant="outline" onClick={() => setIsAddDialogOpen(true)}>
                                    Add Patient
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Name</TableHead>
                                            <TableHead className="font-semibold">Age</TableHead>
                                            <TableHead className="font-semibold">Vitals (Ht/Wt)</TableHead>
                                            <TableHead className="font-semibold">Registered</TableHead>
                                            <TableHead className="text-right font-semibold">Action</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {patients.map((patient) => (
                                            <TableRow key={patient._id} className="hover:bg-slate-50 transition-colors">
                                                <TableCell className="font-medium text-slate-900">
                                                    {patient.name}
                                                </TableCell>
                                                <TableCell>{patient.age} yrs</TableCell>
                                                <TableCell>
                                                    {patient.height}cm / {patient.weight}kg
                                                </TableCell>
                                                <TableCell>
                                                    {patient.created_at ? new Date(patient.created_at).toLocaleDateString() : 'N/A'}
                                                </TableCell>
                                                <TableCell className="text-right space-x-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                                        onClick={() => router.push(`/patients/${patient._id}`)}
                                                    >
                                                        View Details
                                                    </Button>
                                                    {(user?.role === 'admin' || user?.role === 'doctor') && (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                                            onClick={async (e) => {
                                                                e.stopPropagation();
                                                                if (confirm(`Delete patient ${patient.name}?`)) {
                                                                    try {
                                                                        await api.delete(`/delete_patient/${patient._id}`);
                                                                        toast.success('Patient deleted');
                                                                        fetchPatients();
                                                                    } catch (err: any) {
                                                                        toast.error(err.response?.data?.detail || 'Delete failed');
                                                                    }
                                                                }
                                                            }}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination Controls */}
                            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                                <div className="text-sm text-slate-500">
                                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, total)}</span> of <span className="font-medium">{total}</span> patients
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        disabled={page === 1}
                                    >
                                        <ChevronLeft className="h-4 w-4 mr-1" />
                                        Previous
                                    </Button>
                                    <div className="text-sm font-medium px-2">
                                        Page {page} of {totalPages}
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                        disabled={page === totalPages}
                                    >
                                        Next
                                        <ChevronRight className="h-4 w-4 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            <AddPatientDialog
                open={isAddDialogOpen}
                onOpenChange={setIsAddDialogOpen}
                onSuccess={fetchPatients}
            />
        </div>
    );
}
