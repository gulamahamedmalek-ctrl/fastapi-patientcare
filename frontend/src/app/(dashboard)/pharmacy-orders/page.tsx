"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, PackageSearch, Search, ChevronLeft, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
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

interface PrescribedItem {
    inventory_id: string;
    item_name: string;
    quantity: number;
    dosage: string;
    duration: string;
}

interface PharmacyOrder {
    _id: string;
    patient_id: string;
    patient_name: string;
    doctor_name: string;
    medical_record_id: string;
    items: PrescribedItem[];
    status: 'pending' | 'fulfilled' | 'cancelled';
    created_at: string;
}

export default function PharmacyOrdersPage() {
    const { user } = useAuth();
    const [orders, setOrders] = useState<PharmacyOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("pending");

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/pharmacy/orders", {
                params: { search, status: statusFilter, limit, page }
            });
            setOrders(response.data.data || []);
            setTotal(response.data.total || 0);
        } catch (error) {
            console.error("Failed to fetch pharmacy orders:", error);
            toast.error("Failed to load pharmacy orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setPage(1);
    }, [search, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => fetchOrders(), 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter, page]);

    const handleFulfill = async (orderId: string) => {
        if (!confirm("Fulfill order? This will deduct stock and generate a patient invoice.")) return;

        try {
            const res = await api.put(`/api/pharmacy/orders/${orderId}/fulfill`);
            toast.success(`Order fulfilled! Bill: $${res.data.generated_bill.toFixed(2)}`);
            fetchOrders();
        } catch (error: any) {
            console.error("Fulfillment failed", error);
            toast.error(error.response?.data?.detail || "Failed to fulfill order. Check stock.");
        }
    };

    const handleCancel = async (orderId: string) => {
        if (!confirm("Are you sure you want to cancel this order?")) return;

        try {
            await api.put(`/api/pharmacy/orders/${orderId}/cancel`);
            toast.success("Order cancelled");
            fetchOrders();
        } catch (error) {
            console.error("Cancellation failed", error);
            toast.error("Failed to cancel order");
        }
    };

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Pharmacy Orders</h1>
                    <p className="text-slate-500 mt-1">Manage and fulfill prescriptions written by doctors.</p>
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
                                variant={statusFilter === "fulfilled" ? "default" : "outline"}
                                onClick={() => setStatusFilter("fulfilled")}
                                className={statusFilter === "fulfilled" ? "bg-emerald-600 hover:bg-emerald-700" : "text-emerald-600 border-emerald-200"}
                            >
                                Fulfilled
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center items-center p-12">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : orders.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <PackageSearch className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No Orders Found</h3>
                            <p className="text-sm mt-1 mb-4 text-center max-w-sm">There are no pharmacy orders matching your criteria.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Date</TableHead>
                                            <TableHead className="font-semibold">Patient & Doctor</TableHead>
                                            <TableHead className="font-semibold">Prescribed Items</TableHead>
                                            <TableHead className="font-semibold">Status</TableHead>
                                            <TableHead className="font-semibold text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {orders.map((order) => (
                                            <TableRow key={order._id} className="hover:bg-slate-50">
                                                <TableCell className="text-slate-500 text-sm whitespace-nowrap">
                                                    {new Date(order.created_at).toLocaleDateString()} <br />
                                                    <span className="text-xs">{new Date(order.created_at).toLocaleTimeString()}</span>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-slate-900">{order.patient_name}</div>
                                                    <div className="text-xs text-slate-500">Dr. {order.doctor_name}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <ul className="text-sm text-slate-700 space-y-1">
                                                        {order.items.map((item, idx) => (
                                                            <li key={idx} className="flex justify-between w-64">
                                                                <span>• {item.item_name}</span>
                                                                <span className="font-medium ml-4">x{item.quantity}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            order.status === 'fulfilled' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                order.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                                    'bg-slate-50 text-slate-700 border-slate-200'
                                                        }
                                                    >
                                                        {order.status.toUpperCase()}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {order.status === 'pending' && (user?.role === 'admin' || user?.role === 'pharmacist') && (
                                                        <div className="flex justify-end gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                onClick={() => handleFulfill(order._id)}
                                                            >
                                                                <CheckCircle2 className="h-4 w-4 mr-1" /> Fulfill
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-slate-400 hover:text-red-600"
                                                                onClick={() => handleCancel(order._id)}
                                                            >
                                                                <XCircle className="h-4 w-4" />
                                                            </Button>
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
