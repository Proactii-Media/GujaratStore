
import { NextRequest, NextResponse } from "next/server";
import { RazorpayService } from "@/services/razorpay.service";
import { z } from "zod";

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1, "Razorpay order ID is required"),
  razorpay_payment_id: z.string().min(1, "Razorpay payment ID is required"),
  razorpay_signature: z.string().min(1, "Razorpay signature is required"),
  orderId: z.string().min(1, "Order ID is required"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = verifyPaymentSchema.parse(body);

    // 1. Verify Razorpay signature
    const verificationResult = RazorpayService.verifyPaymentSignature({
      razorpay_order_id: validatedData.razorpay_order_id,
      razorpay_payment_id: validatedData.razorpay_payment_id,
      razorpay_signature: validatedData.razorpay_signature,
    });

    if (!verificationResult.success || !verificationResult.data) {
      return NextResponse.json(
        {
          success: false,
          error: verificationResult.message || "Payment signature verification failed",
        },
        { status: 400 }
      );
    }

    // 2. Fetch actual Razorpay order
    const orderDetails = await RazorpayService.fetchOrder(
      validatedData.razorpay_order_id
    );

    if (!orderDetails.success || !orderDetails.data) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to fetch Razorpay order details",
        },
        { status: 400 }
      );
    }

    const razorpayOrder = orderDetails.data;

    // 3. Check internal order ID
    if (razorpayOrder.receipt !== validatedData.orderId) {
      return NextResponse.json(
        {
          success: false,
          error: "Order ID does not match",
        },
        { status: 400 }
      );
    }

    // 4. Fetch actual payment details
    const paymentDetails = await RazorpayService.fetchPayment(
      validatedData.razorpay_payment_id
    );

    if (!paymentDetails.success || !paymentDetails.data) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to fetch payment details from Razorpay",
        },
        { status: 400 }
      );
    }

    const payment = paymentDetails.data;

    // 5. Verify payment belongs to the same Razorpay order
    if (payment.order_id !== validatedData.razorpay_order_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Payment does not belong to this Razorpay order",
        },
        { status: 400 }
      );
    }

    // 6. Verify actual payment amount matches Razorpay order amount
    if (payment.amount !== razorpayOrder.amount) {
      return NextResponse.json(
        {
          success: false,
          error: "Payment amount does not match the order amount",
        },
        { status: 400 }
      );
    }

    // 7. Verify currency
    if (
      payment.currency !== "INR" ||
      razorpayOrder.currency !== "INR"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid payment currency",
        },
        { status: 400 }
      );
    }

    // 8. Only captured payments are accepted
    if (payment.status !== "captured") {
      return NextResponse.json(
        {
          success: false,
          error: `Payment not captured. Status: ${payment.status}`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payment verified successfully",
        data: {
          paymentId: validatedData.razorpay_payment_id,
          orderId: validatedData.orderId,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          method: payment.method,
          verifiedAt: new Date().toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify payment error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request data",
          details: error.errors.map((err) => ({
            field: err.path.join("."),
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to verify payment",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Method not allowed",
    },
    { status: 405 }
  );
}
