import json

from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .models import Contact, ContactSession, ContactStatus


def _payload_from_request(request):
    if request.content_type == "application/json":
        try:
            return json.loads(request.body.decode("utf-8"))
        except json.JSONDecodeError:
            return None

    return request.POST


def _update_contact_session(contact, status_message):
    now = timezone.now()

    active_session = (
        ContactSession.objects.filter(contact=contact, ended_at__isnull=True)
        .order_by("-started_at")
        .first()
    )

    if "online" in status_message.casefold():
        if active_session:
            active_session.last_active_at = now
            active_session.save(update_fields=["last_active_at"])
            return active_session

        return ContactSession.objects.create(
            contact=contact,
            started_at=now,
            last_active_at=now,
        )

    if active_session:
        active_session.ended_at = now
        active_session.save(update_fields=["ended_at"])
        return active_session

    return None


@csrf_exempt
@require_POST
def status_ping(request):
    payload = _payload_from_request(request)

    if payload is None:
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    contact_name = (payload.get("contact_name") or payload.get("name") or "").strip()
    status_message = (payload.get("status_message") or payload.get("status") or "").strip()

    if not contact_name:
        return JsonResponse({"error": "contact_name is required."}, status=400)

    contact, _created = Contact.objects.get_or_create(name=contact_name)
    contact_status = ContactStatus.objects.create(
        contact=contact,
        status_message=status_message,
    )
    contact_session = _update_contact_session(contact, status_message)

    return JsonResponse(
        {
            "id": contact_status.id,
            "contact": {
                "id": contact.id,
                "name": contact.name,
            },
            "contact_name": contact.name,
            "status_message": contact_status.status_message,
            "session": {
                "id": contact_session.id,
                "started_at": contact_session.started_at.isoformat(),
                "last_active_at": contact_session.last_active_at.isoformat(),
                "ended_at": contact_session.ended_at.isoformat() if contact_session.ended_at else None,
            } if contact_session else None,
            "created_at": contact_status.created_at.isoformat(),
        },
        status=201,
    )
