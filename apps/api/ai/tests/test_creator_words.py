import re

from ai.agent.creator_words import CreatorRequest, patterns_for


def read(message: str, is_follow_up: bool = False):
    return patterns_for(CreatorRequest(message, is_follow_up))


def allows(pattern: str, *words: str) -> list[bool]:
    return [re.fullmatch(pattern, word) is not None for word in words]


def test_it_only_allows_the_day_the_creator_named():
    day = read("Move my Monday dentist to next Friday at 3 PM").day
    assert allows(day, "monday", "next friday") == [True, True]
    assert allows(day, "friday", "next monday", "2027-01-08", "unknown") == [False] * 4


def test_it_only_allows_the_period_and_weekdays_the_creator_named():
    words = read("Keep weekends free next month")
    assert allows(words.period, "next month", "january", "2027-01-01 to 2027-01-31") == [True, False, False]
    assert allows(words.weekday, "weekend", "friday") == [True, False]
    assert allows(read("Block every Sunday in January").period, "january") == [True]
    assert allows(read("On Mondays I work").weekday, "monday") == [True]


def test_it_allows_everything_when_the_words_alone_do_not_say_it_all():
    for message in ["Block 5 January to 9 January", "Take the first week of May off", "I am away until Friday"]:
        words = read(message)
        assert allows(words.day, "2027-01-05", "unknown", "friday") == [True, True, True]
        assert allows(words.period, "2027-01-05 to 2027-01-09") == [True]
        assert allows(words.weekday, "sunday") == [True]


def test_it_knows_when_no_day_or_period_was_named():
    words = read("Add a shoot at 3 PM")
    assert allows(words.day, "unknown", "today") == [True, False]
    assert allows(words.period, "unknown", "this week") == [True, False]
    assert allows(read("Add a shoot next week").day, "2027-01-05") == [True]
    # In a follow-up, the day may be in the message before it.
    assert allows(read("at 3 PM", is_follow_up=True).day, "friday") == [True]


def test_it_knows_that_weekdays_were_named():
    assert read("I am not available on Sundays any more").names_weekdays is True
    assert read("Take next week off").names_weekdays is False
    assert read("Yes, please", is_follow_up=True).names_weekdays is None


def test_it_only_allows_whole_hours_when_the_creator_names_no_minutes():
    time = read("Book a shoot tomorrow at 6 PM for 2 hours").time
    assert allows(time, "18:00", "20:05", "25:00") == [True, False, False]
    assert allows(read("Doctor on Wednesday 11:30 to 12:15").time, "12:15") == [True]
    assert allows(read("A 45 minute call on Friday at 3 PM").time, "15:45") == [True]


def test_letters_and_digits_of_other_alphabets_count_as_in_the_old_code():
    # JavaScript's \d and \b only know English letters and digits, and Python's know all of them.
    assert allows(read("A shoot at ३:३० on Friday").time, "15:30") == [False]
    assert allows(read("कfriday").day, "friday") == [True]
