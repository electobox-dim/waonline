from django.urls import path

from . import views


urlpatterns = [
    path("contacts/status-ping", views.status_ping, name="contact-status-ping"),
]
