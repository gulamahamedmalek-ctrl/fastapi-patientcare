"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { Loader2, Activity, ShieldAlert, History } from "lucide-react";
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

interface AuditLog {
    _id: string;
    timestamp: string;
    user_email: string;
    action: string;
    target_id: string;
    details: any;
}

export default function AuditLogsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const router = useRouter();
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && user?.role !== 'admin') {
            router.push('/dashboard');
            return;
        }

        const fetchLogs = async () => {
            try {
                const response = await api.get("/api/admin/audit_logs");
                setLogs(response.data?.data || response.data || []);
            } catch (error) {
                console.error("Failed to fetch audit logs:", error);
            } finally {
                setLoading(false);
            }
        };

        if (user?.role === 'admin') {
            fetchLogs();
        }
    }, [user, authLoading, router]);

    if (authLoading || loading) {
        return (
            <div className="flex justify-center items-center h-full min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (user?.role !== 'admin') {
        return null; // Will redirect via useEffect
    }

    const formatAction = (action: string) => {
        return action.replace(/_/g, " ");
    };

    return (
        <div className="space-y-6 max-w-6xl mx-auto">
            <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shadow-inner">
                    <ShieldAlert className="h-6 w-6 text-slate-100" />
                </div>
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">System Audit Logs</h1>
                    <p className="text-slate-500 mt-1">Monitor critical administrative actions and system modifications.</p>
                </div>
            </div>

            <Card className="border-slate-200 shadow-sm border-t-4 border-t-slate-800">
                <CardHeader className="bg-white border-b border-slate-100 pb-4">
                    <div className="flex items-center text-slate-700 font-medium">
                        <History className="mr-2 h-5 w-5" /> Recent Activity
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {logs.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <Activity className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No Logs Found</h3>
                            <p className="text-sm mt-1 text-center max-w-sm">No administrative actions have been recorded yet.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow>
                                        <TableHead className="font-semibold w-[180px]">Timestamp</TableHead>
                                        <TableHead className="font-semibold">User</TableHead>
                                        <TableHead className="font-semibold">Action</TableHead>
                                        <TableHead className="font-semibold">Target</TableHead>
                                        <TableHead className="font-semibold">Details</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {logs.map((log) => (
                                        <TableRow key={log._id} className="hover:bg-slate-50 transition-colors font-mono text-sm">
                                            <TableCell className="text-slate-500 whitespace-nowrap">
                                                {new Date(log.timestamp).toLocaleString(undefined, {
                                                    year: "numeric", month: "short", day: "numeric",
                                                    hour: "2-digit", minute: "2-digit", second: "2-digit"
                                                })}
                                            </TableCell>
                                            <TableCell className="font-medium text-slate-900">
                                                {log.user_email}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-300 rounded">
                                                    {formatAction(log.action)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-slate-500 max-w-[150px] truncate" title={log.target_id}>
                                                {log.target_id || "N/A"}
                                            </TableCell>
                                            <TableCell className="text-xs text-slate-500 max-w-[300px]">
                                                <div className="truncate" title={JSON.stringify(log.details)}>
                                                    {JSON.stringify(log.details)}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
