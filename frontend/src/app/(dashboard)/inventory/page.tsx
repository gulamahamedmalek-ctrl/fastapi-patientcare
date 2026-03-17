"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Plus, Search, Package, AlertTriangle, ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from "lucide-react";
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
import AddSupplyDialog from "@/components/inventory/AddSupplyDialog";

interface InventoryItem {
    _id: string;
    item_name: string;
    category: string;
    quantity: number;
    unit_price: number;
    updated_at?: string;
    created_at?: string;
}

export default function InventoryPage() {
    const { user } = useAuth();
    const [items, setItems] = useState<InventoryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [exporting, setExporting] = useState(false);

    // Pagination state
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const limit = 10;

    const fetchInventory = async () => {
        try {
            setLoading(true);
            const response = await api.get("/api/inventory", {
                params: { search, limit, page }
            });
            setItems(response.data.data || []);
            setTotal(response.data.total || 0);
        } catch (error) {
            console.error("Failed to fetch inventory:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleExport = async (format: 'excel' | 'pdf') => {
        try {
            setExporting(true);
            const response = await api.get(`/api/export/inventory?format=${format}`, {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `inventory_export.${format === 'excel' ? 'xlsx' : 'pdf'}`);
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

    useEffect(() => {
        setPage(1);
    }, [search]);

    useEffect(() => {
        const timer = setTimeout(() => fetchInventory(), 300);
        return () => clearTimeout(timer);
    }, [search, page]);

    const totalPages = Math.ceil(total / limit) || 1;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Pharmacy & Inventory</h1>
                    <p className="text-slate-500 mt-1">Manage hospital supplies, medications, and equipment.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        className="bg-white"
                        onClick={() => handleExport('excel')}
                        disabled={exporting || items.length === 0}
                    >
                        <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                        Excel
                    </Button>
                    <Button
                        variant="outline"
                        className="bg-white"
                        onClick={() => handleExport('pdf')}
                        disabled={exporting || items.length === 0}
                    >
                        <FileText className="mr-2 h-4 w-4 text-red-600" />
                        PDF
                    </Button>
                    {(user?.role === 'admin' || user?.role === 'pharmacist') && (
                        <Button onClick={() => setIsAddDialogOpen(true)} className="bg-blue-600 hover:bg-blue-700">
                            <Plus className="mr-2 h-4 w-4" />
                            Add Supply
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
                                placeholder="Search inventory items..."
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
                    ) : items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                            <Package className="h-12 w-12 text-slate-300 mb-4" />
                            <h3 className="text-lg font-medium text-slate-900">Inventory Empty</h3>
                            <p className="text-sm mt-1 mb-4 text-center max-w-sm">There are no items currently in stock. Add supplies to start tracking inventory.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow>
                                            <TableHead className="font-semibold">Item Name</TableHead>
                                            <TableHead className="font-semibold">Category</TableHead>
                                            <TableHead className="font-semibold text-right">Quantity In Stock</TableHead>
                                            <TableHead className="font-semibold text-right">Unit Price</TableHead>
                                            <TableHead className="font-semibold text-right">Last Updated</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {items.map((item) => (
                                            <TableRow key={item._id} className="hover:bg-slate-50 transition-colors">
                                                <TableCell className="font-medium text-slate-900">
                                                    {item.item_name}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 capitalize">
                                                        {item.category}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <span className={`inline-flex items-center ${item.quantity < 10 ? 'text-red-600 font-semibold' : 'text-slate-900'}`}>
                                                        {item.quantity < 10 && <AlertTriangle className="mr-1 h-3 w-3" />}
                                                        {item.quantity}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right">${(item.unit_price ?? 0).toFixed(2)}</TableCell>
                                                <TableCell className="text-right text-slate-500">
                                                    {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : (item.created_at ? new Date(item.created_at).toLocaleDateString() : 'N/A')}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination Controls */}
                            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                                <div className="text-sm text-slate-500">
                                    Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, total)}</span> of <span className="font-medium">{total}</span> items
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

            <AddSupplyDialog
                open={isAddDialogOpen}
                onOpenChange={setIsAddDialogOpen}
                onSuccess={fetchInventory}
            />
        </div>
    );
}
