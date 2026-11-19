
from django.contrib import admin
from .models import Role, OrganisationMembership, OrganizationInvitation


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'name',
        'code',
        'is_system_role',
        'created_at',
    )

    search_fields = ('name', 'code')

    list_filter = ('is_system_role',)

    filter_horizontal = ('permissions',)


@admin.register(OrganisationMembership)
class OrganisationMembershipAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'user',
        'organization',
        'role',
        'status',
        'joined_at',
    )

    search_fields = (
        'user__username',
        'organization__name',
        'role__name',
    )

    list_filter = (
        'status',
        'role',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
    )

@admin.register(OrganizationInvitation)
class OrganizationInvitationAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'email',
        'organization',
        'role',
        'status',
        'invited_by',
        'expires_at',
        'created_at',
    )

    search_fields = (
        'email',
        'organization__name',
    )

    list_filter = (
        'status',
        'role',
    )

    readonly_fields = (
        'token',
        'status',
        'accepted_at',
        'created_at',
        'updated_at',
    )
