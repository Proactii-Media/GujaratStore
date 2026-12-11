
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    const adminUsername = process.env.ADMIN_USERNAME;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const jwtSecret =
      process.env.JWT_SECRET || "gujarat_store_admin_secret_key_2025_secure";

    if (!adminUsername || !adminPassword) {
      return NextResponse.json(
        { success: false, message: "Admin credentials not configured" },
        { status: 500 }
      );
    }

    if (username === adminUsername && password === adminPassword) {
      // Generate JWT token
      const token = jwt.sign({ username, role: "admin" }, jwtSecret, {
        expiresIn: "1d",
      });

      // Set authentication cookie
      const cookieStore = await cookies();
      cookieStore.set({
        name: "admin_auth_token",
        value: token,
        httpOnly: true,
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24,
        sameSite: "lax",
      });

      // Send admin login notification email
      try {
    const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT || 587) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          "Not available";

        const loginTime = new Date().toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata",
        });

        await transporter.sendMail({
          from: process.env.SMTP_USER,
          to: "contact@thegujaratstore.com",
          subject: "Admin Login Notification - The Gujarat Store",
    
html: `
  <div style="font-family:Arial,sans-serif;background:#f5f5f5;padding:25px;">
    <div style="max-width:550px;margin:auto;background:#ffffff;border:1px solid #eeeeee;border-radius:8px;overflow:hidden;">

      <div style="background:#C93326;padding:20px;text-align:center;">
        <h2 style="color:#ffffff;margin:0;">The Gujarat Store</h2>
        <p style="color:#ffffff;margin:6px 0 0;font-size:13px;">
          Admin Login Notification
        </p>
      </div>

      <div style="padding:25px;">
        <h3 style="color:#16a34a;margin-top:0;">
          Admin Login Successful
        </h3>

        <p style="color:#555;font-size:14px;">
          An admin has successfully logged in to your website.
        </p>

        <p style="font-size:14px;color:#333;">
          <strong>Username:</strong> ${username}
        </p>

        <p style="font-size:14px;color:#333;">
          <strong>Date & Time:</strong> ${loginTime}
        </p>

        <p style="font-size:14px;color:#333;">
          <strong>IP Address:</strong> ${ipAddress}
        </p>

        <hr style="border:none;border-top:1px solid #eeeeee;margin:20px 0;">

        <p style="font-size:13px;color:#C93326;">
          If this login was not authorized, please check your admin account security.
        </p>
      </div>

      <div style="background:#f9f9f9;padding:15px;text-align:center;">
        <p style="font-size:12px;color:#999;margin:0;">
          © ${new Date().getFullYear()} The Gujarat Store. All rights reserved.
        </p>
      </div>

    </div>
  </div>
`,

        });
      } catch (emailError) {
        console.error("Admin login notification email failed:", emailError);
      }

      return NextResponse.json(
        { success: true, message: "Authentication successful" },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Invalid credentials" },
      { status: 401 }
    );
  } catch (error) {
    console.error("Admin auth error:", error);
    return NextResponse.json(
      { success: false, message: "Authentication failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete("admin_auth_token");

  return NextResponse.json(
    { success: true, message: "Logged out successfully" },
    { status: 200 }
  );
}
