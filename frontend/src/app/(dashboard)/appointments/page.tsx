"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, CalendarPlus, Clock, Search, CalendarDays, MoreHorizontal, ChevronLeft, ChevronRight } from "lucide-react";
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import BookAppointmentDialog from "@/components/appointments/BookAppointmentDialog";

interface Appointment {
    _id: string;
    patient_id: string;
    patient_name?: string;
    doctor_name: string;
    diagnosis?: string;
    reason?: string;
    treatment?: string;
    appointment_date?: string;
    date?: string;
    notes?: string;
    status?: string;
}

export default function AppointmentsPage() {
    const { user } = useAuth();
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [isBookDialogOpen, setIsBookDialogOpen] = useState(false);

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fetchAppointments = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/appointments", {
                params: { search, limit, page }
            });
            setAppointments(response.data.appointments || []);
            setTotal(response.data.total || 0);
        } catch (error) {
            console.error("Failed to fetch appointments:", error);
            toast.error("Failed to load appointments.");
        } finally {
            setLoading(false);
        }
    };

    const handleStatusUpdate = async (appointmentId: string, newStatus: string) => {
        try {
            // Optimistic update
            setAppointments(prev => prev.map(a => a._id === appointmentId ? { ...a, status: newStatus } : a));

            await api.post(`/update_appointment_status/${appointmentId}`, { status: newStatus });
            toast.success("Appointment status updated");
        } catch (error) {
            console.error("Failed to update status:", error);
            toast.error("Failed to update status");
            fetchAppointments(); // Revert
        }
    };

    const handleCheckIn = async (apt: Appointment) => {
        const symptoms = window.prompt(`Enter chief complaint or symptoms for ${apt.patient_name || 'the patient'} (Used for AI Triage):`);

        if (symptoms === null) return; // Cancelled prompt
        if (!symptoms.trim()) {
            toast.error("Symptoms are required for AI Triaging");
            return;
        }

        try {
            toast.info("Analyzing symptoms and generating Queue Token...");

            // 1. Generate the token
            const res = await api.post("/api/queue/generate", {
                patient_id: apt.patient_id,
                patient_name: apt.patient_name || 'Patient',
                doctor_id: apt.doctor_name,
                symptoms: symptoms
            });

            // 2. Alert success with Priority
            const priority = res.data.triage_priority || 'Normal';
            toast.success(`Checked In! Token #${res.data.token_number} | Priority: ${priority}`);

            // 3. Mark appointment as In Queue
            await handleStatusUpdate(apt._id, "In Queue");
        } catch (error: any) {
            console.error("Check-in failed:", error);
            toast.error(error.response?.data?.detail || "Failed to generate Queue token");
        }
    };

    useEffect(() => {
        setPage(1);
    }, [search]);

    useEffect(() => {
        const timer = setTimeout(() => fetchAppointments(), 300);
        return () => clearTimeout(timer);
    }, [search, page]);

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Appointments</h1>
                    <p className="text-slate-500 mt-1">Manage hospital visits and medical records.</p>
                </div>
                {(user?.role === 'admin' || user?.role === 'receptionist') && (
                    <Button onClick={() => setIsBookDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                        <CalendarPlus className="mr-2 h-4 w-4" />
                        Book Appointment
                    </Button>
                )}
            </div>

            <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-white border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-4 w-full md:w-1/3">
                        <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                            <Input
                                type="search"
                                placeholder="Search by doctor or diagnosis..."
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
                    ) : appointments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <CalendarDays className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No Appointments</h3>
                            <p className="text-sm mt-1 mb-4 text-center max-w-sm">There are no global appointments to display yet. Create a new medical record for a patient to populate this list.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Date</TableHead>
                                            <TableHead className="font-semibold">Doctor</TableHead>
                                            <TableHead className="font-semibold">Diagnosis</TableHead>
                                            <TableHead className="font-semibold">Status</TableHead>
                                            {(user?.role === 'admin' || user?.role === 'receptionist') && (
                                                <TableHead className="font-semibold text-right">Actions</TableHead>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {appointments.map((apt) => (
                                            <TableRow key={apt._id} className="hover:bg-slate-50 transition-colors">
                                                <TableCell className="font-medium text-slate-900">
                                                    <div className="flex items-center">
                                                        <Clock className="mr-2 h-4 w-4 text-slate-400" />
                                                        {new Date(apt.date || apt.appointment_date || Date.now()).toLocaleDateString()}
                                                    </div>
                                                </TableCell>
                                                <TableCell>Dr. {apt.doctor_name || 'N/A'}</TableCell>
                                                <TableCell className="max-w-[200px] truncate">{apt.reason || apt.diagnosis || 'N/A'}</TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            apt.status === "Completed" ? "bg-green-50 text-green-700 border-green-200" :
                                                                apt.status === "Cancelled" ? "bg-red-50 text-red-700 border-red-200" :
                                                                    "bg-blue-50 text-blue-700 border-blue-200"
                                                        }
                                                    >
                                                        {apt.status || "Scheduled"}
                                                    </Badge>
                                                </TableCell>
                                                {(user?.role === 'admin' || user?.role === 'receptionist') && (
                                                    <TableCell className="text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                                    <span className="sr-only">Open menu</span>
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>

                                                                {apt.status !== "Completed" && apt.status !== "Cancelled" && apt.status !== "In Queue" && (
                                                                    <>
                                                                        <DropdownMenuItem
                                                                            onClick={() => handleCheckIn(apt)}
                                                                            className="font-semibold text-blue-600 focus:text-blue-700"
                                                                        >
                                                                            Check In (Add to Queue)
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuSeparator />
                                                                    </>
                                                                )}

                                                                <DropdownMenuItem onClick={() => handleStatusUpdate(apt._id, "Scheduled")}>
                                                                    Mark as Scheduled
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem onClick={() => handleStatusUpdate(apt._id, "Completed")}>
                                                                    Mark as Completed
                                                                </DropdownMenuItem>

                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem onClick={() => handleStatusUpdate(apt._id, "Cancelled")} className="text-red-600">
                                                                    Cancel Appointment
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination Controls */}
                            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                                <div className="text-sm text-slate-500">
                                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, total)}</span> of <span className="font-medium">{total}</span> appointments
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

            <BookAppointmentDialog
                open={isBookDialogOpen}
                onOpenChange={setIsBookDialogOpen}
                onSuccess={fetchAppointments}
            />
        </div>
    );
}
