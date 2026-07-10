from django.contrib import admin
from django.utils import timezone
from unfold.admin import ModelAdmin
from unfold.contrib.filters.admin import RelatedDropdownFilter

from .models import Contact, ContactSession, ContactStatus


def format_datetime_with_seconds(value):
    if not value:
        return "-"

    return timezone.localtime(value).strftime("%Y-%m-%d %H:%M:%S")


@admin.register(Contact)
class ContactAdmin(ModelAdmin):
    list_display = ("name", "created_at", "updated_at")
    search_fields = ("name",)
    readonly_fields = ("created_at", "updated_at")


@admin.register(ContactStatus)
class ContactStatusAdmin(ModelAdmin):
    list_display = ("contact", "status_message", "created_at_display", "updated_at_display")
    search_fields = ("contact__name", "status_message")
    list_filter = (("contact", RelatedDropdownFilter), "created_at", "updated_at")
    list_filter_submit = True
    readonly_fields = ("created_at", "updated_at")

    @admin.display(description="Created at", ordering="created_at")
    def created_at_display(self, obj):
        return format_datetime_with_seconds(obj.created_at)

    @admin.display(description="Updated at", ordering="updated_at")
    def updated_at_display(self, obj):
        return format_datetime_with_seconds(obj.updated_at)


@admin.register(ContactSession)
class ContactSessionAdmin(ModelAdmin):
    list_display = ("contact", "started_at_display", "status", "duration")
    search_fields = ("contact__name",)
    list_filter = (("contact", RelatedDropdownFilter), "started_at", "ended_at")
    list_filter_submit = True

    @admin.display(description="Started at", ordering="started_at")
    def started_at_display(self, obj):
        return format_datetime_with_seconds(obj.started_at)
