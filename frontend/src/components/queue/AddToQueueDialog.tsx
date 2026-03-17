"use client";

import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { api } from "@/services/api";
import { Loader2, Search } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

const formSchema = z.object({
    patient_id: z.string().min(1, "Patient is required."),
    patient_name: z.string().min(1, "Patient name is required."),
    doctor_id: z.string().min(2, "Doctor is required."),
    symptoms: z.string().optional(),
});

interface Patient {
    _id: string;
    name: string;
    age?: number;
    phone?: string;
}

interface Doctor {
    name: string;
    email: string;
    speciality?: string;
}

interface AddToQueueDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
}

export default function AddToQueueDialog({ open, onOpenChange, onSuccess }: AddToQueueDialogProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [patients, setPatients] = useState<Patient[]>([]);
    const [patientSearch, setPatientSearch] = useState("");
    const [patientSearching, setPatientSearching] = useState(false);
    const [showPatientList, setShowPatientList] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

    useEffect(() => {
        if (open) {
            api.get("/api/doctors").then((res) => setDoctors(res.data || [])).catch(console.error);
            setSelectedPatient(null);
            setPatientSearch("");
            setPatients([]);
        }
    }, [open]);

    // Debounced patient search
    useEffect(() => {
        if (patientSearch.length < 2) {
            setPatients([]);
            setShowPatientList(false);
            return;
        }
        const timer = setTimeout(async () => {
            try {
                setPatientSearching(true);
                const res = await api.get("/api/patients", { params: { search: patientSearch, limit: 8 } });
                setPatients(res.data?.data || []);
                setShowPatientList(true);
            } catch (err) {
                console.error(err);
            } finally {
                setPatientSearching(false);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [patientSearch]);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            patient_id: "",
            patient_name: "",
            doctor_id: "",
            symptoms: "",
        },
    });

    const selectPatient = useCallback((p: Patient) => {
        setSelectedPatient(p);
        setPatientSearch(p.name);
        setShowPatientList(false);
        form.setValue("patient_id", p._id);
        form.setValue("patient_name", p.name);
    }, [form]);

    async function onSubmit(values: z.infer<typeof formSchema>) {
        try {
            setIsLoading(true);
            await api.post("/api/queue/generate", values);
            toast.success("Patient added to queue successfully");
            form.reset();
            setSelectedPatient(null);
            setPatientSearch("");
            onOpenChange(false);
            onSuccess();
        } catch (error: any) {
            console.error("Failed to add to queue", error);
            toast.error(error.response?.data?.detail || "Failed to generate token");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Add to Queue</DialogTitle>
                    <DialogDescription>
                        Search for a patient by name, assign a doctor, and generate a queue token.
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        {/* Smart Patient Search */}
                        <div className="space-y-1.5">
                            <FormLabel>Patient</FormLabel>
                            <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Type patient name to search..."
                                    className="pl-9"
                                    value={patientSearch}
                                    onChange={(e) => {
                                        setPatientSearch(e.target.value);
                                        if (selectedPatient && e.target.value !== selectedPatient.name) {
                                            setSelectedPatient(null);
                                            form.setValue("patient_id", "");
                                            form.setValue("patient_name", "");
                                        }
                                    }}
                                    onFocus={() => patients.length > 0 && setShowPatientList(true)}
                                />
                                {patientSearching && (
                                    <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-slate-400" />
                                )}
                            </div>

                            {/* Search Results Dropdown */}
                            {showPatientList && patients.length > 0 && (
                                <div className="border border-slate-200 rounded-md bg-white shadow-lg max-h-48 overflow-y-auto z-50">
                                    {patients.map((p) => (
                                        <button
                                            key={p._id}
                                            type="button"
                                            className="w-full text-left px-3 py-2.5 hover:bg-blue-50 transition-colors border-b border-slate-100 last:border-0"
                                            onClick={() => selectPatient(p)}
                                        >
                                            <div className="font-medium text-sm text-slate-900">{p.name}</div>
                                            <div className="text-xs text-slate-500">
                                                {p.age ? `Age: ${p.age}` : ''} {p.phone ? `• ${p.phone}` : ''} • ID: ...{p._id.slice(-6)}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                            {showPatientList && patients.length === 0 && patientSearch.length >= 2 && !patientSearching && (
                                <div className="text-xs text-slate-500 italic px-1 pt-1">No patients found for "{patientSearch}"</div>
                            )}

                            {/* Selected Patient Badge */}
                            {selectedPatient && (
                                <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-blue-50 border border-blue-200 text-sm">
                                    <span className="font-medium text-blue-900">✓ {selectedPatient.name}</span>
                                    <span className="text-blue-600 text-xs ml-auto">ID: ...{selectedPatient._id.slice(-6)}</span>
                                </div>
                            )}

                            {/* Hidden form fields for validation */}
                            <FormField control={form.control} name="patient_id" render={() => (<FormItem><FormMessage /></FormItem>)} />
                        </div>

                        {/* Doctor Dropdown */}
                        <FormField
                            control={form.control}
                            name="doctor_id"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Assign Doctor</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select a doctor..." />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {doctors.map((doc) => (
                                                <SelectItem key={doc.email} value={doc.email}>
                                                    Dr. {doc.name} {doc.speciality ? `— ${doc.speciality}` : ''}
                                                </SelectItem>
                                            ))}
                                            {doctors.length === 0 && (
                                                <SelectItem value="_none" disabled>No doctors found</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {/* Symptoms */}
                        <FormField
                            control={form.control}
                            name="symptoms"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Symptoms (Optional)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="E.g. headache, fever, cough" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="flex justify-end pt-4 space-x-2">
                            <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={isLoading}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isLoading || !selectedPatient} className="bg-blue-600 hover:bg-blue-700">
                                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Generate Token
                            </Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
