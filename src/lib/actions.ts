"use server";

import { doc, updateDoc, getDoc, collection, addDoc, serverTimestamp } from "firebase/firestore";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/firebase";
import type { Notification, Teacher, Class, SalaryGrade, Transaction } from "./types";

export async function confirmSalaryCalculation( { notificationId }: { notificationId: string } ) {
    if (!notificationId) {
        throw new Error("Notification ID is required.");
    }

    const notificationRef = doc(db, "notifications", notificationId);
    const notificationSnap = await getDoc(notificationRef);

    if (!notificationSnap.exists()) {
        throw new Error("Notification not found.");
    }
    
    const notification = notificationSnap.data() as Notification;
    const { metadata } = notification;

    if (!metadata || !metadata.teacherId || !metadata.missedSalary) {
        throw new Error("Notification metadata is incomplete for salary calculation.");
    }

    // Add a transaction to credit the teacher's salary
    await addDoc(collection(db, "transactions"), {
        amount: metadata.missedSalary,
        classId: metadata.classId || null,
        className: metadata.classId ? (await getDoc(doc(db, "classes", metadata.classId))).data()?.name || "N/A" : "Guruh darsi",
        createdAt: serverTimestamp(),
        date: metadata.date,
        paymentMethod: "system",
        receivedBy: "admin",
        status: "confirmed",
        studentId: `manual_salary_${metadata.teacherId}`,
        studentName: `Salary Correction: ${metadata.subject}`,
        type: 'manual_salary_calculation'
    });

    // Mark the notification as read so it disappears from the list
    await updateDoc(notificationRef, {
        read: true,
    });
    
    // Revalidate the path to update the UI
    revalidatePath("/unaccounted-lessons");
}
