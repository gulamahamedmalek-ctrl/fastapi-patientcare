"use client";

import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { api } from "@/services/api";
import { Loader2, Plus, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

// Schema matches the backend MedicalRecord model exactly
const formSchema = z.object({
    patient_id: z.string().min(1, "Patient ID is required."),
    diagnosis: z.string().min(1, "Diagnosis is required."),
    symptoms: z.string().min(1, "Symptoms are required."),
    prescription: z.string().min(1, "Prescription text is required."),
    notes: z.string().optional(),
    prescribed_medicines: z.array(z.object({
        medicine_id: z.string().min(1, "Medicine is required"),
        quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
        dosage: z.string().optional(),
        duration: z.string().optional(),
        instructions: z.string().optional(),
    })).optional(),
    lab_requests: z.array(z.object({
        test_name: z.string().min(1, "Test name is required"),
        notes: z.string().optional()
    })).optional()
});

interface InventoryItem {
    _id: string;
    item_name: string;
    quantity: number;
}

interface AddMedicalRecordDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    patientId: string;
    onSuccess: () => void;
}

export default function AddMedicalRecordDialog({ open, onOpenChange, patientId, onSuccess }: AddMedicalRecordDialogProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [inventory, setInventory] = useState<InventoryItem[]>([]);

    useEffect(() => {
        if (open) {
            api.get("/api/inventory", { params: { limit: 100 } })
                .then((res) => {
                    // Backend returns { data: [...], page, limit, total }
                    const items = res.data?.data || res.data || [];
                    setInventory(items);
                })
                .catch(console.error);
        }
    }, [open]);

    const form = useForm<z.input<typeof formSchema>, any, z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            patient_id: patientId,
            diagnosis: "",
            symptoms: "",
            prescription: "",
            notes: "",
            prescribed_medicines: [],
            lab_requests: [],
        },
    });

    const { fields, append, remove } = useFieldArray({
        control: form.control,
        name: "prescribed_medicines"
    });

    const { fields: labFields, append: appendLab, remove: removeLab } = useFieldArray({
        control: form.control,
        name: "lab_requests"
    });

    // Sync patientId prop
    useEffect(() => {
        form.setValue("patient_id", patientId);
    }, [patientId, form]);

    async function onSubmit(values: z.infer<typeof formSchema>) {
        try {
            setIsLoading(true);
            await api.post("/add_medical_record", values);
            toast.success("Medical record saved successfully");
            form.reset({
                patient_id: patientId,
                diagnosis: "",
                symptoms: "",
                prescription: "",
                notes: "",
                prescribed_medicines: [],
                lab_requests: []
            });
            onOpenChange(false);
            onSuccess();
        } catch (error: any) {
            console.error("Failed to add medical record", error);
            const detail = error.response?.data?.detail;
            if (Array.isArray(detail)) {
                toast.error(detail[0]?.msg || "Validation error");
            } else {
                toast.error(detail || "Failed to add record");
            }
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[650px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Add New Medical Record</DialogTitle>
                    <DialogDescription>
                        Log a consultation with diagnosis, symptoms, and prescriptions. Prescribed medicines auto-create a pharmacy order.
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        {/* Symptoms */}
                        <FormField
                            control={form.control}
                            name="symptoms"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Symptoms</FormLabel>
                                    <FormControl>
                                        <Textarea placeholder="Patient complaints: headache, fever..." className="resize-y" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {/* Diagnosis */}
                        <FormField
                            control={form.control}
                            name="diagnosis"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Diagnosis</FormLabel>
                                    <FormControl>
                                        <Textarea placeholder="E.g. Viral Fever, Mild Dehydration..." className="resize-y" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {/* Prescription Text */}
                        <FormField
                            control={form.control}
                            name="prescription"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Prescription / Treatment Notes</FormLabel>
                                    <FormControl>
                                        <Textarea placeholder="Take rest, drink fluids, Paracetamol 500mg..." className="resize-y" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {/* Additional Notes */}
                        <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Additional Notes (Optional)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Follow-up in 3 days..." {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {/* Prescriptions Section */}
                        <div className="pt-4 border-t border-slate-200">
                            <div className="flex justify-between items-center mb-4">
                                <FormLabel className="text-base font-semibold">Prescribed Medicines (Optional)</FormLabel>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs"
                                    onClick={() => append({ medicine_id: "", quantity: 1, dosage: "", duration: "", instructions: "" })}
                                >
                                    <Plus className="h-3 w-3 mr-1" /> Add Medicine
                                </Button>
                            </div>

                            <div className="space-y-3">
                                {fields.map((field, index) => (
                                    <div key={field.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
                                        <div className="flex gap-2 items-start">
                                            <FormField
                                                control={form.control}
                                                name={`prescribed_medicines.${index}.medicine_id`}
                                                render={({ field: subField }) => (
                                                    <FormItem className="flex-[3]">
                                                        <Select onValueChange={subField.onChange} defaultValue={subField.value}>
                                                            <FormControl>
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select medicine..." />
                                                                </SelectTrigger>
                                                            </FormControl>
                                                            <SelectContent>
                                                                {inventory.map(med => (
                                                                    <SelectItem key={med._id} value={med._id}>
                                                                        {med.item_name} (Stock: {med.quantity})
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={form.control}
                                                name={`prescribed_medicines.${index}.quantity`}
                                                render={({ field: subField }) => (
                                                    <FormItem className="flex-1">
                                                        <FormControl>
                                                            <Input type="number" placeholder="Qty" {...subField} value={subField.value as number} />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                                onClick={() => remove(index)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <FormField
                                                control={form.control}
                                                name={`prescribed_medicines.${index}.dosage`}
                                                render={({ field: subField }) => (
                                                    <FormItem>
                                                        <FormControl>
                                                            <Input placeholder="Dosage (e.g. 500mg)" {...subField} />
                                                        </FormControl>
                                                    </FormItem>
                                                )}
                                            />
                                            <FormField
                                                control={form.control}
                                                name={`prescribed_medicines.${index}.duration`}
                                                render={({ field: subField }) => (
                                                    <FormItem>
                                                        <FormControl>
                                                            <Input placeholder="Duration (e.g. 5 days)" {...subField} />
                                                        </FormControl>
                                                    </FormItem>
                                                )}
                                            />
                                        </div>
                                    </div>
                                ))}
                                {fields.length === 0 && (
                                    <p className="text-sm text-slate-500 italic text-center py-2 bg-slate-50 rounded border border-dashed border-slate-200">
                                        No medicines prescribed yet.
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Lab Requests Section */}
                        <div className="pt-4 border-t border-slate-200">
                            <div className="flex justify-between items-center mb-4">
                                <FormLabel className="text-base font-semibold">Lab Tests (Optional)</FormLabel>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs"
                                    onClick={() => appendLab({ test_name: "", notes: "" })}
                                >
                                    <Plus className="h-3 w-3 mr-1" /> Request Test
                                </Button>
                            </div>

                            <div className="space-y-3">
                                {labFields.map((field, index) => (
                                    <div key={field.id} className="flex gap-2 items-start">
                                        <FormField
                                            control={form.control}
                                            name={`lab_requests.${index}.test_name`}
                                            render={({ field: subField }) => (
                                                <FormItem className="flex-[2]">
                                                    <FormControl>
                                                        <Input placeholder="E.g. Complete Blood Count" {...subField} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name={`lab_requests.${index}.notes`}
                                            render={({ field: subField }) => (
                                                <FormItem className="flex-[3]">
                                                    <FormControl>
                                                        <Input placeholder="Instructions for lab tech" {...subField} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                            onClick={() => removeLab(index)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                                {labFields.length === 0 && (
                                    <p className="text-sm text-slate-500 italic text-center py-2 bg-slate-50 rounded border border-dashed border-slate-200">
                                        No lab tests ordered.
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end pt-4 space-x-2">
                            <Button variant="outline" type="button" onClick={() => onOpenChange(false)} disabled={isLoading}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700">
                                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Save Record
                            </Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
