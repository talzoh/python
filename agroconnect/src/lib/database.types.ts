
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "animal_events": {
                  Row: {
                    "amount_xof": number | null,"animal_id": string,"created_at": string,"happened_on": string,"id": string,"kind": Database["public"]['Enums']["animal_event_kind"],"next_due_on": string | null,"notes": string | null,"owner_id": string,"unit": string | null,"value": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_xof"?: number | null,"animal_id": string,"created_at"?: string,"happened_on"?: string,"id"?: string,"kind": Database["public"]['Enums']["animal_event_kind"],"next_due_on"?: string | null,"notes"?: string | null,"owner_id"?: string,"unit"?: string | null,"value"?: number | null
                  }
                  Update: {
                    "amount_xof"?: number | null,"animal_id"?: string,"created_at"?: string,"happened_on"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["animal_event_kind"],"next_due_on"?: string | null,"notes"?: string | null,"owner_id"?: string,"unit"?: string | null,"value"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_events_animal_id_owner_id_fkey"
      columns: ["animal_id","owner_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "animal_events_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"animals": {
                  Row: {
                    "born_on": string | null,"breed": string | null,"created_at": string,"farm_id": string,"headcount": number,"id": string,"mother_id": string | null,"name": string | null,"owner_id": string,"sex": string | null,"species": Database["public"]['Enums']["animal_species"],"status": Database["public"]['Enums']["animal_status"],"tag": string
                  }
                  ComputedFields: never
                  Insert: {
                    "born_on"?: string | null,"breed"?: string | null,"created_at"?: string,"farm_id": string,"headcount"?: number,"id"?: string,"mother_id"?: string | null,"name"?: string | null,"owner_id"?: string,"sex"?: string | null,"species": Database["public"]['Enums']["animal_species"],"status"?: Database["public"]['Enums']["animal_status"],"tag": string
                  }
                  Update: {
                    "born_on"?: string | null,"breed"?: string | null,"created_at"?: string,"farm_id"?: string,"headcount"?: number,"id"?: string,"mother_id"?: string | null,"name"?: string | null,"owner_id"?: string,"sex"?: string | null,"species"?: Database["public"]['Enums']["animal_species"],"status"?: Database["public"]['Enums']["animal_status"],"tag"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "animals_farm_id_owner_id_fkey"
      columns: ["farm_id","owner_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "animals_mother_id_owner_id_fkey"
      columns: ["mother_id","owner_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "animals_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"target_id": string | null,"target_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "id": number,"is_active": boolean,"name_fr": string,"name_wo": string | null,"position": number,"scope": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"is_active"?: boolean,"name_fr": string,"name_wo"?: string | null,"position"?: number,"scope": string,"slug": string
                  }
                  Update: {
                    "id"?: never,"is_active"?: boolean,"name_fr"?: string,"name_wo"?: string | null,"position"?: number,"scope"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"hidden_at": string | null,"id": string,"parent_id": string | null,"post_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"hidden_at"?: string | null,"id"?: string,"parent_id"?: string | null,"post_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"hidden_at"?: string | null,"id"?: string,"parent_id"?: string | null,"post_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_parent_id_post_id_fkey"
      columns: ["parent_id","post_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id","post_id"]
    },{
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_members": {
                  Row: {
                    "conversation_id": string,"is_owner": boolean,"joined_at": string,"last_read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"is_owner"?: boolean,"joined_at"?: string,"last_read_at"?: string,"user_id": string
                  }
                  Update: {
                    "conversation_id"?: string,"is_owner"?: boolean,"joined_at"?: string,"last_read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_members_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "category_id": number | null,"created_at": string,"created_by": string | null,"description": string | null,"direct_key": string | null,"id": string,"kind": Database["public"]['Enums']["conversation_kind"],"last_message_at": string,"listing_id": string | null,"members_count": number,"region_id": number | null,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: number | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"direct_key"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["conversation_kind"],"last_message_at"?: string,"listing_id"?: string | null,"members_count"?: number,"region_id"?: number | null,"title"?: string | null
                  }
                  Update: {
                    "category_id"?: number | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"direct_key"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["conversation_kind"],"last_message_at"?: string,"listing_id"?: string | null,"members_count"?: number,"region_id"?: number | null,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"crop_events": {
                  Row: {
                    "cost_xof": number | null,"created_at": string,"crop_id": string,"happened_on": string,"id": string,"kind": Database["public"]['Enums']["crop_event_kind"],"notes": string | null,"owner_id": string,"quantity": number | null,"unit": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_xof"?: number | null,"created_at"?: string,"crop_id": string,"happened_on"?: string,"id"?: string,"kind": Database["public"]['Enums']["crop_event_kind"],"notes"?: string | null,"owner_id"?: string,"quantity"?: number | null,"unit"?: string | null
                  }
                  Update: {
                    "cost_xof"?: number | null,"created_at"?: string,"crop_id"?: string,"happened_on"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["crop_event_kind"],"notes"?: string | null,"owner_id"?: string,"quantity"?: number | null,"unit"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "crop_events_crop_id_owner_id_fkey"
      columns: ["crop_id","owner_id"]
isOneToOne: false
      referencedRelation: "crops"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "crop_events_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"crops": {
                  Row: {
                    "created_at": string,"expected_harvest_on": string | null,"id": string,"name": string,"owner_id": string,"plot_id": string,"sown_on": string | null,"status": Database["public"]['Enums']["crop_status"],"variety": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expected_harvest_on"?: string | null,"id"?: string,"name": string,"owner_id"?: string,"plot_id": string,"sown_on"?: string | null,"status"?: Database["public"]['Enums']["crop_status"],"variety"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"expected_harvest_on"?: string | null,"id"?: string,"name"?: string,"owner_id"?: string,"plot_id"?: string,"sown_on"?: string | null,"status"?: Database["public"]['Enums']["crop_status"],"variety"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "crops_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "crops_plot_id_owner_id_fkey"
      columns: ["plot_id","owner_id"]
isOneToOne: false
      referencedRelation: "plots"
      referencedColumns: ["id","owner_id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "id": number,"name": string,"region_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"name": string,"region_id": number
                  }
                  Update: {
                    "id"?: never,"name"?: string,"region_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"farm_transactions": {
                  Row: {
                    "amount_xof": number,"animal_event_id": string | null,"created_at": string,"crop_event_id": string | null,"farm_id": string,"happened_on": string,"id": string,"kind": Database["public"]['Enums']["transaction_kind"],"label": string,"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_xof": number,"animal_event_id"?: string | null,"created_at"?: string,"crop_event_id"?: string | null,"farm_id": string,"happened_on"?: string,"id"?: string,"kind": Database["public"]['Enums']["transaction_kind"],"label": string,"owner_id"?: string
                  }
                  Update: {
                    "amount_xof"?: number,"animal_event_id"?: string | null,"created_at"?: string,"crop_event_id"?: string | null,"farm_id"?: string,"happened_on"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["transaction_kind"],"label"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "farm_transactions_animal_event_id_fkey"
      columns: ["animal_event_id"]
isOneToOne: true
      referencedRelation: "animal_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "farm_transactions_crop_event_id_fkey"
      columns: ["crop_event_id"]
isOneToOne: true
      referencedRelation: "crop_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "farm_transactions_farm_id_owner_id_fkey"
      columns: ["farm_id","owner_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "farm_transactions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"farms": {
                  Row: {
                    "area_ha": number | null,"commune": string | null,"created_at": string,"id": string,"name": string,"owner_id": string,"region_id": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "area_ha"?: number | null,"commune"?: string | null,"created_at"?: string,"id"?: string,"name": string,"owner_id"?: string,"region_id"?: number | null
                  }
                  Update: {
                    "area_ha"?: number | null,"commune"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"region_id"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "farms_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "farms_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followed_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followed_id": string,"follower_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"followed_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_followed_id_fkey"
      columns: ["followed_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_media": {
                  Row: {
                    "height": number | null,"id": number,"kind": Database["public"]['Enums']["media_kind"],"listing_id": string,"path": string,"position": number,"size_bytes": number | null,"thumb_path": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "height"?: number | null,"id"?: never,"kind": Database["public"]['Enums']["media_kind"],"listing_id": string,"path": string,"position"?: number,"size_bytes"?: number | null,"thumb_path"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "height"?: number | null,"id"?: never,"kind"?: Database["public"]['Enums']["media_kind"],"listing_id"?: string,"path"?: string,"position"?: number,"size_bytes"?: number | null,"thumb_path"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_media_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "category_id": number,"commune": string | null,"created_at": string,"department_id": number | null,"description": string,"favorites_count": number,"hidden_at": string | null,"id": string,"negotiable": boolean,"price_xof": number,"quantity": number,"region_id": number,"search_text": string | null,"seller_id": string,"show_phone": boolean,"sponsored_until": string | null,"status": Database["public"]['Enums']["listing_status"],"title": string,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": number,"commune"?: string | null,"created_at"?: string,"department_id"?: number | null,"description"?: string,"favorites_count"?: number,"hidden_at"?: string | null,"id"?: string,"negotiable"?: boolean,"price_xof": number,"quantity": number,"region_id": number,"search_text"?: never,"seller_id"?: string,"show_phone"?: boolean,"sponsored_until"?: string | null,"status"?: Database["public"]['Enums']["listing_status"],"title": string,"unit": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: number,"commune"?: string | null,"created_at"?: string,"department_id"?: number | null,"description"?: string,"favorites_count"?: number,"hidden_at"?: string | null,"id"?: string,"negotiable"?: boolean,"price_xof"?: number,"quantity"?: number,"region_id"?: number,"search_text"?: never,"seller_id"?: string,"show_phone"?: boolean,"sponsored_until"?: string | null,"status"?: Database["public"]['Enums']["listing_status"],"title"?: string,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_department_id_region_id_fkey"
      columns: ["department_id","region_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id","region_id"]
    },{
      foreignKeyName: "listings_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "attachment_mime": string | null,"attachment_name": string | null,"attachment_path": string | null,"attachment_size": number | null,"body": string,"conversation_id": string,"created_at": string,"deleted_at": string | null,"duration_s": number | null,"id": string,"kind": Database["public"]['Enums']["message_kind"],"search_text": string | null,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_mime"?: string | null,"attachment_name"?: string | null,"attachment_path"?: string | null,"attachment_size"?: number | null,"body"?: string,"conversation_id": string,"created_at"?: string,"deleted_at"?: string | null,"duration_s"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"search_text"?: never,"sender_id"?: string
                  }
                  Update: {
                    "attachment_mime"?: string | null,"attachment_name"?: string | null,"attachment_path"?: string | null,"attachment_size"?: number | null,"body"?: string,"conversation_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"duration_s"?: number | null,"id"?: string,"kind"?: Database["public"]['Enums']["message_kind"],"search_text"?: never,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_preferences": {
                  Row: {
                    "answer": boolean,"comment": boolean,"follow": boolean,"group": boolean,"like": boolean,"listing": boolean,"message": boolean,"order": boolean,"reply": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: boolean,"comment"?: boolean,"follow"?: boolean,"group"?: boolean,"like"?: boolean,"listing"?: boolean,"message"?: boolean,"order"?: boolean,"reply"?: boolean,"user_id": string
                  }
                  Update: {
                    "answer"?: boolean,"comment"?: boolean,"follow"?: boolean,"group"?: boolean,"like"?: boolean,"listing"?: boolean,"message"?: boolean,"order"?: boolean,"reply"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"comment_id": string | null,"conversation_id": string | null,"created_at": string,"id": number,"listing_id": string | null,"message": string | null,"order_id": string | null,"post_id": string | null,"read_at": string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"comment_id"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"id"?: never,"listing_id"?: string | null,"message"?: string | null,"order_id"?: string | null,"post_id"?: string | null,"read_at"?: string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"comment_id"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"id"?: never,"listing_id"?: string | null,"message"?: string | null,"order_id"?: string | null,"post_id"?: string | null,"read_at"?: string | null,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "buyer_id": string,"buyer_phone": string | null,"cancelled_by": string | null,"created_at": string,"delivery": Database["public"]['Enums']["order_delivery"],"id": string,"listing_id": string | null,"note": string | null,"place": string | null,"price_xof": number,"quantity": number,"seller_id": string,"status": Database["public"]['Enums']["order_status"],"title": string,"total_xof": number,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"buyer_phone"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"delivery": Database["public"]['Enums']["order_delivery"],"id"?: string,"listing_id"?: string | null,"note"?: string | null,"place"?: string | null,"price_xof": number,"quantity": number,"seller_id": string,"status"?: Database["public"]['Enums']["order_status"],"title": string,"total_xof": number,"unit": string,"updated_at"?: string
                  }
                  Update: {
                    "buyer_id"?: string,"buyer_phone"?: string | null,"cancelled_by"?: string | null,"created_at"?: string,"delivery"?: Database["public"]['Enums']["order_delivery"],"id"?: string,"listing_id"?: string | null,"note"?: string | null,"place"?: string | null,"price_xof"?: number,"quantity"?: number,"seller_id"?: string,"status"?: Database["public"]['Enums']["order_status"],"title"?: string,"total_xof"?: number,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plots": {
                  Row: {
                    "area_ha": number | null,"created_at": string,"farm_id": string,"id": string,"name": string,"owner_id": string,"soil": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "area_ha"?: number | null,"created_at"?: string,"farm_id": string,"id"?: string,"name": string,"owner_id"?: string,"soil"?: string | null
                  }
                  Update: {
                    "area_ha"?: number | null,"created_at"?: string,"farm_id"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"soil"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "plots_farm_id_owner_id_fkey"
      columns: ["farm_id","owner_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","owner_id"]
    },{
      foreignKeyName: "plots_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"post_likes": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_likes_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"post_media": {
                  Row: {
                    "height": number | null,"id": number,"kind": Database["public"]['Enums']["media_kind"],"path": string,"position": number,"post_id": string,"size_bytes": number | null,"thumb_path": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "height"?: number | null,"id"?: never,"kind": Database["public"]['Enums']["media_kind"],"path": string,"position"?: number,"post_id": string,"size_bytes"?: number | null,"thumb_path"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "height"?: number | null,"id"?: never,"kind"?: Database["public"]['Enums']["media_kind"],"path"?: string,"position"?: number,"post_id"?: string,"size_bytes"?: number | null,"thumb_path"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_media_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_saves": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_saves_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_saves_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "accepted_comment_id": string | null,"author_id": string,"body": string,"category_id": number | null,"comments_count": number,"created_at": string,"edited_at": string | null,"hidden_at": string | null,"id": string,"is_share": boolean,"kind": Database["public"]['Enums']["post_kind"],"likes_count": number,"search_text": string | null,"shared_post_id": string | null,"shares_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_comment_id"?: string | null,"author_id"?: string,"body"?: string,"category_id"?: number | null,"comments_count"?: number,"created_at"?: string,"edited_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"is_share"?: boolean,"kind"?: Database["public"]['Enums']["post_kind"],"likes_count"?: number,"search_text"?: never,"shared_post_id"?: string | null,"shares_count"?: number
                  }
                  Update: {
                    "accepted_comment_id"?: string | null,"author_id"?: string,"body"?: string,"category_id"?: number | null,"comments_count"?: number,"created_at"?: string,"edited_at"?: string | null,"hidden_at"?: string | null,"id"?: string,"is_share"?: boolean,"kind"?: Database["public"]['Enums']["post_kind"],"likes_count"?: number,"search_text"?: never,"shared_post_id"?: string | null,"shares_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_accepted_comment_id_id_fkey"
      columns: ["accepted_comment_id","id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id","post_id"]
    },{
      foreignKeyName: "posts_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_shared_post_id_fkey"
      columns: ["shared_post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"presence": {
                  Row: {
                    "last_seen_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_seen_at"?: string,"user_id": string
                  }
                  Update: {
                    "last_seen_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "presence_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_contacts": {
                  Row: {
                    "contact_email": string | null,"phone": string | null,"user_id": string,"visibility": Database["public"]['Enums']["contact_visibility"],"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_email"?: string | null,"phone"?: string | null,"user_id": string,"visibility"?: Database["public"]['Enums']["contact_visibility"],"whatsapp"?: string | null
                  }
                  Update: {
                    "contact_email"?: string | null,"phone"?: string | null,"user_id"?: string,"visibility"?: Database["public"]['Enums']["contact_visibility"],"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_contacts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_type": Database["public"]['Enums']["account_type"],"activity": string | null,"avatar_path": string | null,"bio": string | null,"commune": string | null,"created_at": string,"department_id": number | null,"first_name": string,"followers_count": number,"following_count": number,"id": string,"last_name": string,"posts_count": number,"products": (string)[],"region_id": number | null,"role": Database["public"]['Enums']["app_role"],"search_text": string | null,"show_online": boolean,"suspended_at": string | null,"suspension_reason": string | null,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"activity"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"commune"?: string | null,"created_at"?: string,"department_id"?: number | null,"first_name": string,"followers_count"?: number,"following_count"?: number,"id": string,"last_name": string,"posts_count"?: number,"products"?: (string)[],"region_id"?: number | null,"role"?: Database["public"]['Enums']["app_role"],"search_text"?: never,"show_online"?: boolean,"suspended_at"?: string | null,"suspension_reason"?: string | null,"verified_at"?: string | null
                  }
                  Update: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"activity"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"commune"?: string | null,"created_at"?: string,"department_id"?: number | null,"first_name"?: string,"followers_count"?: number,"following_count"?: number,"id"?: string,"last_name"?: string,"posts_count"?: number,"products"?: (string)[],"region_id"?: number | null,"role"?: Database["public"]['Enums']["app_role"],"search_text"?: never,"show_online"?: boolean,"suspended_at"?: string | null,"suspension_reason"?: string | null,"verified_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_department_id_region_id_fkey"
      columns: ["department_id","region_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id","region_id"]
    },{
      foreignKeyName: "profiles_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "country_code": string,"id": number,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code"?: string,"id"?: never,"name": string
                  }
                  Update: {
                    "country_code"?: string,"id"?: never,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"handled_at": string | null,"handled_by": string | null,"id": number,"reason": string,"reporter_id": string,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"reason": string,"reporter_id"?: string,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"reason"?: string,"reporter_id"?: string,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"tutorials": {
                  Row: {
                    "cost_xof": number | null,"materials": (string)[],"post_id": string,"results": string | null,"search_text": string | null,"steps": (string)[],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_xof"?: number | null,"materials"?: (string)[],"post_id": string,"results"?: string | null,"search_text"?: never,"steps": (string)[],"title": string
                  }
                  Update: {
                    "cost_xof"?: number | null,"materials"?: (string)[],"post_id"?: string,"results"?: string | null,"search_text"?: never,"steps"?: (string)[],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tutorials_post_id_fkey"
      columns: ["post_id"]
isOneToOne: true
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_requests": {
                  Row: {
                    "created_at": string,"document_path": string | null,"handled_at": string | null,"handled_by": string | null,"id": number,"message": string,"status": Database["public"]['Enums']["verification_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_path"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"message": string,"status"?: Database["public"]['Enums']["verification_status"],"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"document_path"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: never,"message"?: string,"status"?: Database["public"]['Enums']["verification_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_requests_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_group_members":
{ Args: { "p_conversation_id": string,"p_members": (string)[] }; Returns: undefined
                           },
"admin_reports":
{ Args: { "p_status"?: Database["public"]['Enums']["report_status"] }; Returns: {
              "created_at": string,"details": string,"excerpt": string,"id": number,"is_hidden": boolean,"link_id": string,"owner": string,"owner_id": string,"reason": string,"reporter": string,"target_id": string,"target_type": Database["public"]['Enums']["report_target"],"total": number
            }[]
                           },
"admin_resolve_report":
{ Args: { "p_report_id": number,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_set_hidden":
{ Args: { "p_hidden": boolean,"p_id": string,"p_type": Database["public"]['Enums']["report_target"] }; Returns: undefined
                           },
"admin_set_role":
{ Args: { "p_role": Database["public"]['Enums']["app_role"],"p_user": string }; Returns: undefined
                           },
"admin_set_suspended":
{ Args: { "p_reason"?: string,"p_suspended": boolean,"p_user": string }; Returns: undefined
                           },
"admin_set_verified":
{ Args: { "p_user": string,"p_verified": boolean }; Returns: undefined
                           },
"admin_sponsor_listing":
{ Args: { "p_days": number,"p_listing": string }; Returns: undefined
                           },
"admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"create_group":
{ Args: { "p_members": (string)[],"p_title": string }; Returns: string
                           },
"create_post":
{ Args: { "p_body": string,"p_category_id"?: number,"p_kind": Database["public"]['Enums']["post_kind"],"p_media"?: Json,"p_shared_post_id"?: string,"p_tutorial"?: Json }; Returns: string
                           },
"delete_message":
{ Args: { "p_message_id": string }; Returns: string
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"farm_summary":
{ Args: { "p_year": number }; Returns: Json
                           },
"feed_following":
{ Args: Record<PropertyKey, never>; Returns: {
              "accepted_comment_id": string | null,
"author_id": string,
"body": string,
"category_id": number | null,
"comments_count": number,
"created_at": string,
"edited_at": string | null,
"hidden_at": string | null,
"id": string,
"is_share": boolean,
"kind": Database["public"]['Enums']["post_kind"],
"likes_count": number,
"search_text": string | null,
"shared_post_id": string | null,
"shares_count": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: false
        isSetofReturn: true
      } },
"heartbeat":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"join_community":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"listing_phone":
{ Args: { "p_listing_id": string }; Returns: string
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"my_conversations":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"kind": Database["public"]['Enums']["conversation_kind"],"last_body": string,"last_deleted": boolean,"last_kind": Database["public"]['Enums']["message_kind"],"last_message_at": string,"last_sender_id": string,"listing_id": string,"listing_title": string,"other_avatar": string,"other_first_name": string,"other_id": string,"other_last_name": string,"other_verified": boolean,"title": string,"unread": number
            }[]
                           },
"place_order":
{ Args: { "p_delivery": Database["public"]['Enums']["order_delivery"],"p_listing_id": string,"p_note"?: string,"p_phone"?: string,"p_place"?: string,"p_price": number,"p_quantity": number }; Returns: string
                           },
"save_listing":
{ Args: { "p_data": Json,"p_id": string,"p_media"?: Json }; Returns: string
                           },
"set_order_status":
{ Args: { "p_order_id": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: undefined
                           },
"start_direct_conversation":
{ Args: { "p_listing_id"?: string,"p_other": string }; Returns: string
                           },
"unread_counts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            "account_type": "agriculteur"|"eleveur"|"agriculteur_eleveur"|"acheteur"|"vendeur_materiel"|"fournisseur"|"technicien","animal_event_kind": "pesee"|"alimentation"|"vaccination"|"soin"|"saillie"|"mise_bas"|"vente"|"mortalite"|"autre","animal_species": "bovin"|"ovin"|"caprin"|"volaille"|"porcin"|"equin"|"asin"|"camelin"|"lapin"|"poisson"|"autre","animal_status": "actif"|"vendu"|"mort","app_role": "member"|"moderator"|"admin","contact_visibility": "members"|"mutual"|"private","conversation_kind": "direct"|"group"|"community","crop_event_kind": "semis"|"irrigation"|"fertilisation"|"traitement"|"entretien"|"recolte"|"autre","crop_status": "planifiee"|"en_cours"|"recoltee"|"abandonnee","listing_status": "active"|"paused"|"sold","media_kind": "image"|"video","message_kind": "text"|"image"|"video"|"audio"|"file","notification_type": "follow"|"like"|"comment"|"reply"|"answer"|"message"|"group"|"listing"|"alert"|"order","order_delivery": "retrait"|"livraison","order_status": "en_attente"|"confirmee"|"livree"|"refusee"|"annulee","post_kind": "actualite"|"question"|"conseil"|"recolte"|"elevage"|"tutoriel","report_status": "ouvert"|"traite"|"rejete","report_target": "post"|"comment"|"listing"|"profile"|"message","transaction_kind": "depense"|"recette","verification_status": "en_attente"|"acceptee"|"refusee"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_type": ["agriculteur", "eleveur", "agriculteur_eleveur", "acheteur", "vendeur_materiel", "fournisseur", "technicien"],"animal_event_kind": ["pesee", "alimentation", "vaccination", "soin", "saillie", "mise_bas", "vente", "mortalite", "autre"],"animal_species": ["bovin", "ovin", "caprin", "volaille", "porcin", "equin", "asin", "camelin", "lapin", "poisson", "autre"],"animal_status": ["actif", "vendu", "mort"],"app_role": ["member", "moderator", "admin"],"contact_visibility": ["members", "mutual", "private"],"conversation_kind": ["direct", "group", "community"],"crop_event_kind": ["semis", "irrigation", "fertilisation", "traitement", "entretien", "recolte", "autre"],"crop_status": ["planifiee", "en_cours", "recoltee", "abandonnee"],"listing_status": ["active", "paused", "sold"],"media_kind": ["image", "video"],"message_kind": ["text", "image", "video", "audio", "file"],"notification_type": ["follow", "like", "comment", "reply", "answer", "message", "group", "listing", "alert", "order"],"order_delivery": ["retrait", "livraison"],"order_status": ["en_attente", "confirmee", "livree", "refusee", "annulee"],"post_kind": ["actualite", "question", "conseil", "recolte", "elevage", "tutoriel"],"report_status": ["ouvert", "traite", "rejete"],"report_target": ["post", "comment", "listing", "profile", "message"],"transaction_kind": ["depense", "recette"],"verification_status": ["en_attente", "acceptee", "refusee"]
          }
        }
} as const
