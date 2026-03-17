"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Plus, Users, UserMinus, ShieldAlert, UserCheck, UserX, Clock } from "lucide-react";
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
import AddUserDialog from "@/components/users/AddUserDialog";

interface StaffUser {
    _id: string;
    name: string;
    email: string;
    role: string;
    speciality?: string;
    mobile?: string;
    status?: string;
    created_at?: string;
}

export default function UsersPage() {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<StaffUser[]>([]);
    const [pendingUsers, setPendingUsers] = useState<StaffUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const [staffRes, pendingRes] = await Promise.all([
                api.get("/api/staff"),
                api.get("/api/admin/pending-users"),
            ]);
            setUsers(staffRes.data.data || []);
            setPendingUsers(pendingRes.data.data || []);
        } catch (error) {
            console.error("Failed to fetch users:", error);
            toast.error("Failed to load staff accounts.");
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (userId: string, userName: string) => {
        try {
            await api.post(`/api/admin/approve/${userId}`);
            toast.success(`${userName} approved!`, { description: "They can now log in." });
            fetchUsers();
        } catch (error) {
            toast.error("Failed to approve user");
        }
    };

    const handleReject = async (userId: string, userName: string) => {
        if (!confirm(`Are you sure you want to reject ${userName}'s registration?`)) return;
        try {
            await api.post(`/api/admin/reject/${userId}`);
            toast.info(`${userName}'s registration rejected.`);
            fetchUsers();
        } catch (error) {
            toast.error("Failed to reject user");
        }
    };

    const handleDeleteUser = async (userId: string, userName: string) => {
        if (!confirm(`Are you sure you want to deactivate ${userName}'s account?`)) return;
        try {
            await api.delete(`/api/staff/${userId}`);
            toast.success("Account deactivated successfully");
            fetchUsers();
        } catch (error) {
            toast.error("Failed to deactivate account");
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    if (currentUser?.role !== 'admin') {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-slate-500 min-h-[60vh]">
                <ShieldAlert className="h-16 w-16 text-red-400 mb-4" />
                <h2 className="text-2xl font-bold text-slate-900">Access Denied</h2>
                <p className="mt-2 text-center max-w-md">You do not have permission to view or manage staff accounts.</p>
            </div>
        );
    }

    const getStatusBadge = (status?: string) => {
        switch (status) {
            case "pending":
                return <Badge className="bg-amber-100 text-amber-800">Pending</Badge>;
            case "rejected":
                return <Badge className="bg-red-100 text-red-800">Rejected</Badge>;
            case "approved":
                return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
            default:
                return <Badge className="bg-green-100 text-green-800">Active</Badge>;
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">User Management</h1>
                    <p className="text-slate-500 mt-1">Manage staff accounts, approvals, and system access.</p>
                </div>
                <Button onClick={() => setIsAddDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                    <Plus className="mr-2 h-4 w-4" />
                    New Staff Account
                </Button>
            </div>

            {/* Pending Approvals Section */}
            {pendingUsers.length > 0 && (
                <Card className="border-amber-200 shadow-sm bg-amber-50/30">
                    <CardHeader className="bg-white border-b border-amber-100 pb-4">
                        <div className="flex items-center gap-2">
                            <Clock className="h-5 w-5 text-amber-600" />
                            <h3 className="font-semibold text-lg text-amber-900">
                                Pending Registrations ({pendingUsers.length})
                            </h3>
                        </div>
                        <p className="text-sm text-amber-700 mt-1">
                            These users have registered and verified their email. They need your approval to access the system.
                        </p>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-amber-50/50">
                                    <TableRow>
                                        <TableHead className="font-semibold">Name</TableHead>
                                        <TableHead className="font-semibold">Email</TableHead>
                                        <TableHead className="font-semibold">Role</TableHead>
                                        <TableHead className="font-semibold">Speciality</TableHead>
                                        <TableHead className="font-semibold">Applied</TableHead>
                                        <TableHead className="text-right font-semibold">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {pendingUsers.map((staff) => (
                                        <TableRow key={staff._id} className="hover:bg-amber-50 transition-colors">
                                            <TableCell className="font-medium text-slate-900">
                                                {staff.name}
                                            </TableCell>
                                            <TableCell>{staff.email}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="capitalize bg-slate-100">
                                                    {staff.role}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-slate-600">
                                                {staff.role === 'doctor' ? (staff.speciality || '—') : '—'}
                                            </TableCell>
                                            <TableCell className="text-slate-500">
                                                {staff.created_at ? new Date(staff.created_at).toLocaleDateString() : 'N/A'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        size="sm"
                                                        className="bg-green-600 hover:bg-green-700"
                                                        onClick={() => handleApprove(staff._id, staff.name)}
                                                    >
                                                        <UserCheck className="h-4 w-4 mr-1" />
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                                        onClick={() => handleReject(staff._id, staff.name)}
                                                    >
                                                        <UserX className="h-4 w-4 mr-1" />
                                                        Reject
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Active Staff Section */}
            <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-white border-b border-slate-100 pb-4">
                    <h3 className="font-semibold text-lg">Active Staff</h3>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center items-center p-12">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : users.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <Users className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No staff found</h3>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow>
                                        <TableHead className="font-semibold">Name</TableHead>
                                        <TableHead className="font-semibold">Contact Info</TableHead>
                                        <TableHead className="font-semibold">Role</TableHead>
                                        <TableHead className="font-semibold">Speciality</TableHead>
                                        <TableHead className="font-semibold">Status</TableHead>
                                        <TableHead className="font-semibold">Registered</TableHead>
                                        <TableHead className="text-right font-semibold">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {users.map((staff) => (
                                        <TableRow key={staff._id} className="hover:bg-slate-50 transition-colors">
                                            <TableCell className="font-medium text-slate-900">
                                                {staff.name}
                                                {staff.email === currentUser?.email && (
                                                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-normal">You</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span>{staff.email}</span>
                                                    <span className="text-xs text-slate-500">{staff.mobile || 'No mobile'}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="capitalize bg-slate-100">
                                                    {staff.role}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-slate-600">
                                                {staff.role === 'doctor' ? (staff.speciality || '—') : '—'}
                                            </TableCell>
                                            <TableCell>
                                                {getStatusBadge(staff.status)}
                                            </TableCell>
                                            <TableCell className="text-slate-500">
                                                {staff.created_at ? new Date(staff.created_at).toLocaleDateString() : 'N/A'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {staff.email !== currentUser?.email && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleDeleteUser(staff._id, staff.name)}
                                                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                                    >
                                                        <UserMinus className="h-4 w-4 mr-1" />
                                                        Deactivate
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            <AddUserDialog
                open={isAddDialogOpen}
                onOpenChange={setIsAddDialogOpen}
                onSuccess={fetchUsers}
            />
        </div>
    );
}
