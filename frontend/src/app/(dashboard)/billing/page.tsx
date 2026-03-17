"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Receipt, Search, ChevronLeft, ChevronRight, CheckCircle2, XCircle } from "lucide-react";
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

interface LineItem {
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
    type: string;
}

interface Invoice {
    _id: string;
    patient_id: string;
    patient_name: string;
    items: LineItem[];
    subtotal: number;
    tax: number;
    total_amount: number;
    status: 'pending' | 'paid' | 'cancelled';
    created_at: string;
    paid_at?: string;
    created_by: string;
}

export default function BillingPage() {
    const { user } = useAuth();
    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fetchInvoices = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/billing", {
                params: { search, status: statusFilter, limit, page }
            });
            setInvoices(response.data.data || []);
            setTotal(response.data.total || 0);
        } catch (error) {
            console.error("Failed to fetch invoices:", error);
            toast.error("Failed to load invoices");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setPage(1);
    }, [search, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => fetchInvoices(), 300);
        return () => clearTimeout(timer);
    }, [search, statusFilter, page]);

    const handlePayment = async (invoiceId: string) => {
        if (!confirm("Confirm payment received for this invoice?")) return;

        try {
            await api.put(`/api/billing/${invoiceId}`, { status: "paid" });
            toast.success("Invoice marked as paid");
            fetchInvoices();
        } catch (error) {
            console.error("Payment failed", error);
            toast.error("Failed to process payment");
        }
    };

    const handleCancel = async (invoiceId: string) => {
        if (!confirm("Are you sure you want to cancel this invoice?")) return;

        try {
            await api.put(`/api/billing/${invoiceId}`, { status: "cancelled" });
            toast.success("Invoice cancelled");
            fetchInvoices();
        } catch (error) {
            console.error("Cancellation failed", error);
            toast.error("Failed to cancel invoice");
        }
    };

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Billing & Invoices</h1>
                    <p className="text-slate-500 mt-1">Manage patient transactions, consultation fees, and pharmacy bills.</p>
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
                                variant={statusFilter === "paid" ? "default" : "outline"}
                                onClick={() => setStatusFilter("paid")}
                                className={statusFilter === "paid" ? "bg-emerald-600 hover:bg-emerald-700" : "text-emerald-600 border-emerald-200"}
                            >
                                Paid
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    {loading ? (
                        <div className="flex justify-center items-center p-12">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </div>
                    ) : invoices.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <Receipt className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">No Invoices Found</h3>
                            <p className="text-sm mt-1 mb-4 text-center max-w-sm">There are no billing records matching your criteria.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Date</TableHead>
                                            <TableHead className="font-semibold">Patient</TableHead>
                                            <TableHead className="font-semibold">Amount</TableHead>
                                            <TableHead className="font-semibold">Status</TableHead>
                                            <TableHead className="font-semibold text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {invoices.map((invoice) => (
                                            <TableRow key={invoice._id} className="hover:bg-slate-50">
                                                <TableCell className="text-slate-500 text-sm whitespace-nowrap">
                                                    {new Date(invoice.created_at).toLocaleDateString()} <br />
                                                    <span className="text-xs">{new Date(invoice.created_at).toLocaleTimeString()}</span>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-slate-900">{invoice.patient_name}</div>
                                                    <div className="text-xs text-slate-500">ID: {invoice._id.slice(-6).toUpperCase()}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="font-semibold text-slate-900">${invoice.total_amount.toFixed(2)}</div>
                                                    <div className="text-xs text-slate-500">{invoice.items.length} items</div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            invoice.status === 'paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                invoice.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                                    'bg-slate-50 text-slate-700 border-slate-200'
                                                        }
                                                    >
                                                        {invoice.status.toUpperCase()}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {invoice.status === 'pending' && (
                                                        <div className="flex justify-end gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                onClick={() => handlePayment(invoice._id)}
                                                            >
                                                                <CheckCircle2 className="h-4 w-4 mr-1" /> Pay
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-slate-400 hover:text-red-600"
                                                                onClick={() => handleCancel(invoice._id)}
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
