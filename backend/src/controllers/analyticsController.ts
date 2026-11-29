
import { Request, Response } from "express";

export async function getAnalyticsSummary(
  req: Request,
  res: Response
): Promise<void> {
  const serviceUrl = process.env.ANALYTICS_SERVICE_URL;

  if (!serviceUrl) {
    res.status(503).json({
      success: false,
      message: "Analytics service is not configured.",
    });
    return;
  }

  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Authentication token is required.",
    });
    return;
  }

  try {
    const response = await fetch(
      `${serviceUrl.replace(/\/+$/, "")}/api/v1/analytics/summary`,
      {
        method: "GET",
        headers: {
          Authorization: authorization,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10000),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      res.status(response.status).json({
        success: false,
        message:
          typeof data.detail === "string"
            ? data.detail
            : "Analytics service request failed.",
      });
      return;
    }

    res.status(200).json(data);
  } catch {
    res.status(503).json({
      success: false,
      message: "Analytics service is currently unavailable.",
    });
  }
}
