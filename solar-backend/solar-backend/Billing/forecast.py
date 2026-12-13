"""
Usage and bill forecasting for SolarPay (pure Python, no extra packages).

Every customer has a monthly series of units used (kWh).  Several simple models
predict next month's usage; the model with the lowest one-step-ahead backtest
error for THAT customer is chosen.  Because the models are simple, every
forecast can be explained:

    moving_average   mean of the last 3 months
    exp_smoothing    exponentially weighted level (alpha picked from a small grid)
    holt_damped      level + damped trend (follows a rising / falling usage)
    seasonal_naive   same month last year blended with the recent level (12+ months)

Predicted bill = predicted kWh x the customer's tariff.
An 80% range comes from the backtest errors of the chosen model.
"""
import math
from datetime import timedelta
from decimal import Decimal
from statistics import mean

Z80 = 1.2816  # 80% interval for a normal error


# ------------------------------------------------------------------ models
def moving_average(history, k=3):
    return mean(history[-k:])


def _smooth(history, alpha):
    level = history[0]
    for x in history[1:]:
        level = alpha * x + (1 - alpha) * level
    return level


def exp_smoothing(history):
    """Level with the alpha (from a small grid) that fits the history best."""
    if len(history) < 3:
        return mean(history)
    best_alpha, best_err = 0.5, None
    for alpha in (0.2, 0.4, 0.6, 0.8):
        errs, level = [], history[0]
        for x in history[1:]:
            errs.append(abs(x - level))
            level = alpha * x + (1 - alpha) * level
        err = mean(errs)
        if best_err is None or err < best_err:
            best_alpha, best_err = alpha, err
    return _smooth(history, best_alpha)


def holt_damped(history, alpha=0.5, beta=0.3, phi=0.9):
    if len(history) < 3:
        return mean(history)
    level, trend = history[0], history[1] - history[0]
    for x in history[1:]:
        prev = level
        level = alpha * x + (1 - alpha) * (prev + phi * trend)
        trend = beta * (level - prev) + (1 - beta) * phi * trend
    return level + phi * trend


def seasonal_naive(history):
    """Same month last year, blended with the recent average (needs 12+ months)."""
    return 0.5 * history[-12] + 0.5 * mean(history[-3:])


MODELS = [
    ("Moving average (3 months)", moving_average, 1),
    ("Exponential smoothing", exp_smoothing, 2),
    ("Damped trend (Holt)", holt_damped, 4),
    ("Seasonal (same month last year)", seasonal_naive, 12),
]


# --------------------------------------------------------------- backtest
def backtest(history, fn, min_history):
    """One-step-ahead errors: predict each point from the points before it."""
    errors = []
    start = max(3, min_history)
    for t in range(start, len(history)):
        errors.append(history[t] - fn(history[:t]))
    return errors


def forecast_series(history):
    """
    history: list of monthly kWh (oldest first, baseline reading excluded).
    Returns a dict, or None if there is no history at all.
    """
    history = [float(x) for x in history]
    n = len(history)
    if n == 0:
        return None

    chosen = (MODELS[0][0], MODELS[0][1], [])
    if n >= 5:
        best = None
        for name, fn, need in MODELS:
            if n < need + 1:
                continue
            errs = backtest(history, fn, need)
            if len(errs) < 2:
                continue
            mae = mean(abs(e) for e in errs)
            if best is None or mae < best[0]:
                best = (mae, name, fn, errs)
        if best:
            chosen = (best[1], best[2], best[3])

    name, fn, errs = chosen
    point = max(0.0, fn(history))
    mae = mean(abs(e) for e in errs) if errs else None
    if len(errs) >= 2:
        sigma = math.sqrt(mean(e * e for e in errs))
        lower, upper = max(0.0, point - Z80 * sigma), point + Z80 * sigma
    else:
        lower = upper = None

    baseline_errs = backtest(history, moving_average, 1) if n >= 5 else []
    baseline_mae = mean(abs(e) for e in baseline_errs) if baseline_errs else None
    confidence = "good" if n >= 9 else "fair" if n >= 5 else "low"

    return {
        "kwh": round(point, 1),
        "lower": None if lower is None else round(lower, 1),
        "upper": None if upper is None else round(upper, 1),
        "model": name,
        "mae": None if mae is None else round(mae, 1),
        "baseline_mae": None if baseline_mae is None else round(baseline_mae, 1),
        "points": n,
        "confidence": confidence,
    }


# ------------------------------------------------------------ Django glue
def usage_history(customer):
    """Monthly kWh for a customer; the first reading is only a baseline, so it is skipped."""
    readings = list(customer.readings.order_by("reading_date", "id"))
    return [float(r.units_used) for r in readings[1:]], (readings[-1].reading_date if readings else None)


def next_period(last_date):
    nxt = (last_date.replace(day=1) + timedelta(days=32)).replace(day=1)
    return nxt.strftime("%b %Y")


def forecast_customer(customer, save=True):
    """Forecast for one customer (or None if there are no usable readings)."""
    from .models import Forecast

    history, last_date = usage_history(customer)
    result = forecast_series(history)
    if result is None or last_date is None:
        return None
    rate = Decimal(customer.tariff_per_kwh)
    result["period"] = next_period(last_date)
    result["amount"] = float((Decimal(str(result["kwh"])) * rate).quantize(Decimal("0.01")))
    result["lower_amount"] = None if result["lower"] is None else round(result["lower"] * float(rate), 2)
    result["upper_amount"] = None if result["upper"] is None else round(result["upper"] * float(rate), 2)
    result["customer"] = customer
    if save:
        Forecast.objects.update_or_create(
            customer=customer,
            period=result["period"],
            defaults={
                "predicted_kwh": result["kwh"],
                "lower_kwh": result["lower"],
                "upper_kwh": result["upper"],
                "predicted_amount": result["amount"],
                "model_name": result["model"],
                "mae": result["mae"],
                "n_points": result["points"],
            },
        )
    return result


def forecast_all(save=True):
    from .models import CustomerProfile

    out = []
    for c in CustomerProfile.objects.select_related("user"):
        f = forecast_customer(c, save=save)
        if f:
            out.append(f)
    return out